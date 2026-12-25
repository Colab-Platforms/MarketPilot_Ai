import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import {
  canvaIdempotencyKeySchema,
  canvaImportRequestSchema,
  ErrorCode,
  type CanvaConnectStart,
  type CanvaImportRequest,
  type CanvaImportResult,
  type CanvaSaveResult,
  type CanvaSessionList,
  type CanvaSessionOpenResult,
  type CanvaStatus,
} from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, Public, type AuthPrincipal } from '@/modules/identity';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaConnectionService } from './canva-connection.service';
import { CanvaImportService } from './canva-import.service';
import { CanvaEditSessionService } from './canva-edit-session.service';
import { CanvaSaveService } from './canva-save.service';
import { CanvaReturnService } from './canva-return.service';

const FLOW_COOKIE = 'mp_canva_flow';
const FLOW_PATH = '/v1/integrations/canva';

type Result = 'connected' | 'cancelled' | 'failed';

const describe = (cause: unknown) =>
  cause instanceof Error ? `${cause.name}: ${cause.message.trim().split('\n').pop()}` : 'unknown error';

@Controller('integrations/canva')
export class CanvaController {
  private readonly logger = new Logger(CanvaController.name);
  private readonly secureCookies: boolean;
  private readonly webOrigin: string;

  constructor(
    private readonly connections: CanvaConnectionService,
    private readonly flows: CanvaFlowSigner,
    private readonly imports: CanvaImportService,
    private readonly sessions: CanvaEditSessionService,
    private readonly saves: CanvaSaveService,
    private readonly returns: CanvaReturnService,
    config: ConfigService<Env, true>,
  ) {
    this.secureCookies = config.get('NODE_ENV', { infer: true }) === 'production';
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  @Get()
  status(@CurrentAuth() principal: AuthPrincipal): Promise<CanvaStatus> {
    return this.connections.status(principal);
  }

  // A POST, not a redirect: the browser must send its sign-in header to say who is connecting.
  @Post('connect')
  @HttpCode(200)
  async connect(@CurrentAuth() principal: AuthPrincipal, @Res({ passthrough: true }) response: Response): Promise<CanvaConnectStart> {
    const { url, cookie, maxAgeMs } = await this.connections.begin(principal);
    response.cookie(FLOW_COOKIE, cookie, { ...this.cookieOptions(), maxAge: maxAgeMs });
    return { url };
  }

  // Canva sends the browser back here with no sign-in header. The state must match the signed cookie.
  @Public()
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const cookie = (request.cookies as Record<string, unknown> | undefined)?.[FLOW_COOKIE];
    response.clearCookie(FLOW_COOKIE, this.cookieOptions());
    if (error) {
      this.logger.warn(`Canva returned an error to the callback: ${error}`);
      return this.finish(response, error === 'access_denied' ? 'cancelled' : 'failed');
    }
    const flow = await this.flows.read(typeof cookie === 'string' ? cookie : undefined);
    if (!flow || !code || flow.state !== state) {
      const reason = !cookie ? 'no flow cookie' : !flow ? 'invalid or expired flow cookie' : !code ? 'no code' : 'state mismatch';
      this.logger.warn(`Canva callback rejected: ${reason}`);
      return this.finish(response, 'failed');
    }
    try {
      await this.connections.complete(code, flow);
      this.finish(response, 'connected');
    } catch (cause) {
      this.logger.error(`Canva connection failed: ${describe(cause)}`);
      this.finish(response, 'failed');
    }
  }

  // Canva's Return button sends the browser here with a token Canva signed. It is public, because this redirect carries
  // no MarketPilot cookie. The signed token and the session check are what authorise the save, not a sign-in.
  @Public()
  @Get('return')
  async returned(@Query('correlation_jwt') token: string | undefined, @Res() response: Response): Promise<void> {
    const outcome = await this.returns.handle(token);
    response.setHeader('Cache-Control', 'no-store');
    if (outcome.result === 'edited') {
      response.redirect(`${this.webOrigin}/library?canva=edited&session=${outcome.sessionId}`);
      return;
    }
    response.redirect(`${this.webOrigin}/library?canva=${outcome.result}`);
  }

  // Takes a library picture id only. The file is read on the server. The response carries the session ID and Canva's
  // edit address, and never Canva's design ID.
  @Post('designs')
  @Header('Cache-Control', 'no-store')
  createEditDesign(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(canvaImportRequestSchema)) body: CanvaImportRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<CanvaImportResult> {
    const key = canvaIdempotencyKeySchema.safeParse(idempotencyKey);
    if (!key.success) {
      throw new DomainError(ErrorCode.Validation, 'An Idempotency-Key header of 1 to 100 characters is required', 400);
    }
    return this.imports.createEditDesign(principal, body.assetId, key.data);
  }

  @Get('sessions')
  listSessions(
    @CurrentAuth() principal: AuthPrincipal,
    @Query('cursor') cursor: string | undefined,
  ): Promise<CanvaSessionList> {
    return this.sessions.list(principal, cursor);
  }

  // Only the owner can open a session. Canva's edit address is requested again each time, and never stored.
  @Post('sessions/:id/open')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  openSession(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CanvaSessionOpenResult> {
    return this.sessions.open(principal, id);
  }

  // Exports the session's design as PNG, stores it as a new Library picture, and returns it. Saving the same session
  // again returns the same picture. The original picture is never changed.
  @Post('sessions/:id/save-to-library')
  @HttpCode(200)
  saveToLibrary(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CanvaSaveResult> {
    return this.saves.save(principal, id);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async removeSession(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.sessions.remove(principal, id);
  }

  @Delete()
  @HttpCode(204)
  async disconnect(@CurrentAuth() principal: AuthPrincipal): Promise<void> {
    await this.connections.disconnect(principal);
  }

  private finish(response: Response, result: Result): void {
    response.redirect(`${this.webOrigin}/library?canva=${result}`);
  }

  private cookieOptions(): CookieOptions {
    // Lax: Canva returns here by a top-level GET, which Lax cookies accompany.
    return { httpOnly: true, sameSite: 'lax', secure: this.secureCookies, path: FLOW_PATH };
  }
}
