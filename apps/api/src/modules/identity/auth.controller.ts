import { Body, Controller, Get, HttpCode, Logger, Patch, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateLocaleSchema,
  verifyEmailSchema,
  type AuthContext,
  type AuthSessionResponse,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type LoginInput,
  type RegisterInput,
  type UpdateLocaleInput,
  type VerifyEmailInput,
} from '@marketpilot/contracts';
import type { Request, Response } from 'express';
import type { Env } from '@/config';
import { ZodValidationPipe } from '@/common';
import type { AuthPrincipal } from './auth.types';
import { AuthService, type AuthResult } from './auth.service';
import { AuthThrottleService } from './auth-throttle.service';
import { PasswordResetService } from './password-reset.service';
import { AllowUnverified } from './allow-unverified.decorator';
import { CurrentAuth } from './current-auth.decorator';
import { Public } from './public.decorator';
import {
  assertTrustedOrigin,
  clearRefreshCookie,
  readRefreshCookie,
  requestMeta,
  setRefreshCookie,
} from './refresh-cookie';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  private readonly secureCookies: boolean;
  private readonly webOrigin: string;

  constructor(
    private readonly auth: AuthService,
    private readonly throttle: AuthThrottleService,
    private readonly passwordReset: PasswordResetService,
    config: ConfigService<Env, true>,
  ) {
    this.secureCookies = config.get('NODE_ENV', { infer: true }) === 'production';
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const meta = requestMeta(request);
    await this.throttle.attempt('register', body.email, meta.ipAddress);
    return this.respond(response, await this.auth.register(body, meta));
  }

  @Public()
  @HttpCode(200)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const meta = requestMeta(request);
    await this.throttle.attempt('login', body.email, meta.ipAddress);
    const result = await this.auth.login(body, meta);
    await this.throttle.succeeded('login', body.email, meta.ipAddress);
    return this.respond(response, result);
  }

  @Public()
  @HttpCode(204)
  @Post('password/forgot')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
    @Req() request: Request,
  ): Promise<void> {
    await this.throttle.attempt('forgot', body.email, requestMeta(request).ipAddress);
    // Not awaited: the reply takes the same time whether or not the address has an account.
    void this.passwordReset.request(body.email).catch((error: unknown) => {
      this.logger.warn(`Reset email not sent: ${error instanceof Error ? error.message : 'unknown'}`);
    });
  }

  @Public()
  @HttpCode(204)
  @Post('password/reset')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
    @Req() request: Request,
  ): Promise<void> {
    const { ipAddress } = requestMeta(request);
    await this.throttle.attempt('reset', body.email, ipAddress);
    await this.passwordReset.reset(body);
    await this.throttle.succeeded('reset', body.email, ipAddress);
    await this.throttle.succeeded('login', body.email, ipAddress);
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    assertTrustedOrigin(request, this.webOrigin);
    try {
      return this.respond(response, await this.auth.refresh(readRefreshCookie(request)));
    } catch (error) {
      clearRefreshCookie(response, this.secureCookies);
      throw error;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    assertTrustedOrigin(request, this.webOrigin);
    await this.auth.logout(readRefreshCookie(request));
    clearRefreshCookie(response, this.secureCookies);
  }

  @AllowUnverified()
  @HttpCode(204)
  @Post('email/verify')
  async verifyEmail(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
  ): Promise<void> {
    await this.auth.verifyEmail(principal.userId, body.code);
  }

  @AllowUnverified()
  @HttpCode(204)
  @Post('email/resend')
  async resendVerification(@CurrentAuth() principal: AuthPrincipal): Promise<void> {
    await this.auth.resendVerification(principal.userId);
  }

  @AllowUnverified()
  @Get('me')
  me(@CurrentAuth() principal: AuthPrincipal): Promise<AuthContext> {
    return this.auth.me(principal.userId, principal.workspaceId);
  }

  @AllowUnverified()
  @HttpCode(204)
  @Patch('locale')
  async setLocale(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(updateLocaleSchema)) body: UpdateLocaleInput,
  ): Promise<void> {
    await this.auth.setLocale(principal.userId, body.locale);
  }

  private respond(response: Response, result: AuthResult): AuthSessionResponse {
    if (result.refresh) setRefreshCookie(response, result.refresh, this.secureCookies);
    return result.body;
  }
}
