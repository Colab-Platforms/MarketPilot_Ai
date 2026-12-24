import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { deleteAccountSchema, type DeleteAccountInput } from '@marketpilot/contracts';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '@/common';
import type { Env } from '@/config';
import { assertTrustedOrigin, clearRefreshCookie, CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { AccountDeletionService } from './account-deletion.service';

@Controller('account/deletion')
export class AccountController {
  constructor(
    private readonly deletion: AccountDeletionService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @HttpCode(204)
  @Post('code')
  sendCode(@CurrentAuth() principal: AuthPrincipal): Promise<void> {
    return this.deletion.sendCode(principal);
  }

  @HttpCode(204)
  @Post()
  async delete(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(deleteAccountSchema)) body: DeleteAccountInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    assertTrustedOrigin(request, this.config.get('WEB_ORIGIN', { infer: true }));
    await this.deletion.delete(principal, body.code);
    clearRefreshCookie(response, this.config.get('NODE_ENV', { infer: true }) === 'production');
  }
}
