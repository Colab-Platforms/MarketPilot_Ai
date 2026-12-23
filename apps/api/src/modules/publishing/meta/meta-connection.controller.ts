import { Body, Controller, Delete, Get, HttpCode, Logger, Param, ParseUUIDPipe, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { ConnectionList, ConnectStart, DataDeletionStatus, MetaDataDeletionResult, MetaDeletionReceipt } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { CurrentAuth, Public, type AuthPrincipal } from '@/modules/identity';
import { MetaFlowSigner } from './meta-flow';
import { MetaDataDeletionService } from './meta-data-deletion.service';
import { MetaConnectionService } from './meta-connection.service';

const FLOW_COOKIE = 'mp_meta_flow';
const FLOW_PATH = '/v1/integrations/meta';

type Result = 'connected' | 'no_pages' | 'cancelled' | 'unavailable' | 'failed';

// Only the last line: Prisma errors otherwise repeat the query arguments, tokens included.
const describe = (cause: unknown) =>
  cause instanceof Error ? `${cause.name}: ${cause.message.trim().split('\n').pop()}` : 'unknown error';

@Controller('integrations')
export class MetaConnectionController {
  private readonly logger = new Logger(MetaConnectionController.name);
  private readonly secureCookies: boolean;
  private readonly webOrigin: string;

  constructor(
    private readonly connections: MetaConnectionService,
    private readonly flows: MetaFlowSigner,
    private readonly deletion: MetaDataDeletionService,
    config: ConfigService<Env, true>,
  ) {
    this.secureCookies = config.get('NODE_ENV', { infer: true }) === 'production';
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  @Get('connections')
  list(@CurrentAuth() principal: AuthPrincipal): Promise<ConnectionList> {
    return this.connections.list(principal.workspaceId);
  }

  @Delete('connections/:id')
  @HttpCode(204)
  async disconnect(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.connections.disconnect(principal, id);
  }

  @Delete('meta/data')
  deleteMetaData(@CurrentAuth() principal: AuthPrincipal): Promise<MetaDataDeletionResult> {
    return this.connections.deleteMetaData(principal);
  }

  // Meta posts a form with one field, signed_request. The signature is the only proof of who is asking.
  @Public()
  @Post('meta/data-deletion')
  @HttpCode(200)
  requestDeletion(@Body('signed_request') signedRequest: unknown): Promise<MetaDeletionReceipt> {
    return this.deletion.handleMetaRequest(typeof signedRequest === 'string' ? signedRequest : '');
  }

  @Public()
  @Get('meta/data-deletion/:code')
  deletionStatus(@Param('code') code: string): Promise<DataDeletionStatus> {
    return this.deletion.statusOf(code);
  }

  // A POST, not a redirect: the browser must send its sign-in header to say who is connecting.
  @Post('meta/start')
  @HttpCode(200)
  async start(@CurrentAuth() principal: AuthPrincipal, @Res({ passthrough: true }) response: Response): Promise<ConnectStart> {
    const { url, cookie, maxAgeMs } = await this.connections.begin(principal);
    response.cookie(FLOW_COOKIE, cookie, { ...this.cookieOptions(), maxAge: maxAgeMs });
    return { url };
  }

  @Public()
  @Get('meta/callback')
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
      this.logger.warn(`Meta returned an error to the callback: ${error}`);
      return this.finish(response, error === 'access_denied' ? 'cancelled' : 'failed');
    }
    const flow = await this.flows.read(typeof cookie === 'string' ? cookie : undefined);
    if (!flow || !code || flow.state !== state) {
      const reason = !cookie ? 'no flow cookie' : !flow ? 'invalid or expired flow cookie' : !code ? 'no code' : 'state mismatch';
      this.logger.warn(`Meta callback rejected: ${reason}`);
      return this.finish(response, 'failed');
    }
    try {
      const saved = await this.connections.complete(code, flow);
      this.finish(response, saved > 0 ? 'connected' : 'no_pages');
    } catch (cause) {
      this.logger.error(`Meta connection failed: ${describe(cause)}`);
      this.finish(response, this.connections.enabled ? 'failed' : 'unavailable');
    }
  }

  private finish(response: Response, result: Result): void {
    response.redirect(`${this.webOrigin}/settings?meta=${result}#channels`);
  }

  private cookieOptions(): CookieOptions {
    // Lax: Meta returns here by a top-level GET, which Lax cookies accompany.
    return { httpOnly: true, sameSite: 'lax', secure: this.secureCookies, path: FLOW_PATH };
  }
}
