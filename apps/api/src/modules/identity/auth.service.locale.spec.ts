import type { AccountRestoreService } from './account-restore.service';
import type { PrismaService } from '@/infra/prisma';
import { AuthService } from './auth.service';
import type { EmailOtpService } from './email-otp.service';
import type { GoogleProfile } from './google-oauth.service';
import type { PasswordService } from './password.service';
import type { RefreshSessionService } from './refresh-session.service';
import type { TokenService } from './token.service';

const profile: GoogleProfile = { sub: 'g-1', email: 'owner@example.com', emailVerified: true, name: 'Owner' };
const meta = { ipAddress: null, userAgent: null };
const workspace = { id: 'w1', name: 'W', accountType: 'business' as const, status: 'active' };

function build(existing: object | null = null) {
  const created: Record<string, unknown>[] = [];
  const tx = {
    user: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        created.push(data);
        return { id: 'u1', emailVerifiedAt: new Date(), ...data };
      }),
    },
    workspace: { create: jest.fn(async () => workspace) },
    membership: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    $transaction: async (run: (client: typeof tx) => unknown) => run(tx),
    user: { findUnique: jest.fn(async () => existing) },
    membership: { findFirst: jest.fn(async () => ({ role: 'owner', workspace })) },
  } as unknown as PrismaService;
  const service = new AuthService(
    prisma,
    { hash: jest.fn(async () => 'hash') } as unknown as PasswordService,
    { sign: jest.fn(async () => 'access') } as unknown as TokenService,
    { create: jest.fn(async () => ({ sessionId: 's1', token: 't', expiresAt: new Date() })) } as unknown as RefreshSessionService,
    { required: false } as unknown as EmailOtpService,
    {} as AccountRestoreService,
  );
  return { service, created };
}

describe('language chosen before the account exists', () => {
  const registration = { name: 'Rhea', email: 'rhea@example.com', password: 'a-long-password' };

  it('saves it on a new password account', async () => {
    const { service, created } = build();
    await service.register({ ...registration, locale: 'hi' }, meta);
    expect(created[0]).toMatchObject({ locale: 'hi' });
  });

  it('starts in English when none was chosen', async () => {
    const { service, created } = build();
    await service.register(registration, meta);
    expect(created[0]).toMatchObject({ locale: 'en' });
  });

  it('saves it on a new Google account', async () => {
    const { service, created } = build();
    await service.signInWithGoogle(profile, meta, 'hi');
    expect(created[0]).toMatchObject({ locale: 'hi' });
  });

  it('does not change the language of a returning Google user', async () => {
    const { service, created } = build({ id: 'u1', email: profile.email, name: 'Owner', locale: 'en' });
    await service.signInWithGoogle(profile, meta, 'hi');
    expect(created).toHaveLength(0);
  });
});
