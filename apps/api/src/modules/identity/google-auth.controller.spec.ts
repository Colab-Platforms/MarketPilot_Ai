import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { ErrorCode } from '@marketpilot/contracts';
import type { AuthService } from './auth.service';
import { GoogleAuthController } from './google-auth.controller';
import type { GoogleOAuthService } from './google-oauth.service';

const WEB = 'http://localhost:3000';
const FLOW = { state: 'expected-state', verifier: 'v', nonce: 'n' };
const profile = { sub: 'g-1', email: 'owner@example.com', emailVerified: true, name: 'Owner' };

function setup(overrides: { enabled?: boolean; readFlow?: jest.Mock; exchange?: jest.Mock; signIn?: jest.Mock; cookies?: Record<string, string> } = {}) {
  const google = {
    enabled: overrides.enabled ?? true,
    readFlow: overrides.readFlow ?? jest.fn(async () => FLOW),
    exchange: overrides.exchange ?? jest.fn(async () => profile),
  };
  const auth = {
    signInWithGoogle:
      overrides.signIn ??
      jest.fn(async () => ({ body: { accessToken: 'a' }, refresh: { token: 'refresh-token', expiresAt: new Date('2030-01-01') } })),
  };
  const config = { get: (key: keyof Env) => (key === 'WEB_ORIGIN' ? WEB : 'development') } as unknown as ConfigService<Env, true>;
  const controller = new GoogleAuthController(auth as unknown as AuthService, google as unknown as GoogleOAuthService, config);
  const response = { redirect: jest.fn(), clearCookie: jest.fn(), cookie: jest.fn() };
  const request = { cookies: overrides.cookies ?? { mp_oauth: 'flow-cookie' }, ip: '127.0.0.1', headers: {} };
  return { controller, google, auth, response, request };
}

const run = (
  ctx: ReturnType<typeof setup>,
  query: { code?: string; state?: string; error?: string } = { code: 'auth-code', state: FLOW.state },
) => ctx.controller.callback(query.code, query.state, query.error, ctx.request as unknown as Request, ctx.response as unknown as Response);

const failedTo = (response: { redirect: jest.Mock }, reason: string) => expect(response.redirect).toHaveBeenCalledWith(`${WEB}/login?google=${reason}`);
const clearedFlow = (response: { clearCookie: jest.Mock }) => expect(response.clearCookie).toHaveBeenCalledWith('mp_oauth', expect.objectContaining({ path: '/v1/auth/google' }));

describe('GoogleAuthController.callback', () => {
  it('a missing flow cookie fails back to the login page, and the flow cookie is cleared', async () => {
    const ctx = setup({ cookies: {}, readFlow: jest.fn(async () => { throw new DomainError(ErrorCode.Unauthenticated, 'Google sign-in failed', 401); }) });
    await run(ctx);
    failedTo(ctx.response, 'failed');
    clearedFlow(ctx.response);
    expect(ctx.google.exchange).not.toHaveBeenCalled();
  });

  it('a tampered flow cookie fails back to the login page', async () => {
    const ctx = setup({ readFlow: jest.fn(async () => { throw new DomainError(ErrorCode.Unauthenticated, 'Google sign-in failed', 401); }) });
    await run(ctx);
    failedTo(ctx.response, 'failed');
    expect(ctx.auth.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('a state that does not match the cookie fails, and no code is exchanged', async () => {
    const ctx = setup();
    await run(ctx, { code: 'auth-code', state: 'someone-elses-state' });
    failedTo(ctx.response, 'failed');
    expect(ctx.google.exchange).not.toHaveBeenCalled();
  });

  it('a cancelled or denied sign-in is reported as cancelled, and nothing is exchanged', async () => {
    const ctx = setup();
    await run(ctx, { error: 'access_denied' });
    failedTo(ctx.response, 'cancelled');
    clearedFlow(ctx.response);
    expect(ctx.google.exchange).not.toHaveBeenCalled();
  });

  it('another error from Google is reported as failed', async () => {
    const ctx = setup();
    await run(ctx, { error: 'server_error' });
    failedTo(ctx.response, 'failed');
  });

  it('a missing authorization code fails', async () => {
    const ctx = setup();
    await run(ctx, { state: FLOW.state });
    failedTo(ctx.response, 'failed');
    expect(ctx.google.exchange).not.toHaveBeenCalled();
  });

  it('a failed token exchange fails, without signing anyone in', async () => {
    const ctx = setup({ exchange: jest.fn(async () => { throw new DomainError(ErrorCode.Unauthenticated, 'Google sign-in failed', 401); }) });
    await run(ctx);
    failedTo(ctx.response, 'failed');
    expect(ctx.auth.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('an invalid ID token fails, without signing anyone in', async () => {
    const ctx = setup({ exchange: jest.fn(async () => { throw new DomainError(ErrorCode.Unauthenticated, 'Google sign-in failed', 401); }) });
    await run(ctx);
    failedTo(ctx.response, 'failed');
    expect(ctx.auth.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('an unverified Google email is reported as unverified', async () => {
    const ctx = setup({ signIn: jest.fn(async () => { throw new DomainError(ErrorCode.Forbidden, 'Not verified', 403); }) });
    await run(ctx);
    failedTo(ctx.response, 'unverified');
  });

  it('an account linked to a different Google ID is refused as failed, and sets no session', async () => {
    const ctx = setup({ signIn: jest.fn(async () => { throw new DomainError(ErrorCode.Conflict, 'Refused', 409); }) });
    await run(ctx);
    failedTo(ctx.response, 'failed');
    expect(ctx.response.cookie).not.toHaveBeenCalledWith('mp_refresh', expect.anything(), expect.anything());
  });

  it('a successful sign-in sets the refresh cookie, clears the flow cookie, and goes to the web callback', async () => {
    const ctx = setup();
    await run(ctx);
    expect(ctx.response.cookie).toHaveBeenCalledWith('mp_refresh', 'refresh-token', expect.objectContaining({ httpOnly: true, path: '/v1/auth' }));
    clearedFlow(ctx.response);
    expect(ctx.response.redirect).toHaveBeenCalledWith(`${WEB}/auth/callback`);
  });

  it('when Google sign-in is off, the callback is refused as unavailable', async () => {
    const ctx = setup({ enabled: false });
    await run(ctx);
    failedTo(ctx.response, 'unavailable');
    expect(ctx.google.readFlow).not.toHaveBeenCalled();
  });
});
