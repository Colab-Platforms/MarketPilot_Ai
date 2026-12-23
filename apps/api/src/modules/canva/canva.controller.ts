import { Controller, Delete, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { CanvaConnectStart, CanvaStatus } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { CurrentAuth, Public, type AuthPrincipal } from '@/modules/identity';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaConnectionService } from './canva-connection.service';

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
