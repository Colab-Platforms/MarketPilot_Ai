import { SupportStaffService } from './support-staff.service';

function setup(user: { email: string; emailVerifiedAt: Date | null }, env: Record<string, unknown> = {}) {
  const prisma = { user: { findUnique: jest.fn().mockResolvedValue(user) }, withSupportStaff: jest.fn() };
  const values: Record<string, unknown> = {
    SUPPORT_ADMIN_EMAILS: ['help@example.com'],
    NODE_ENV: 'production',
    EMAIL_VERIFICATION_REQUIRED: true,
    ...env,
  };
  const config = { get: (key: string) => values[key] };
  return { prisma, service: new SupportStaffService(prisma as never, {} as never, config as never) };
}

const verified = { email: 'Help@Example.com', emailVerifiedAt: new Date() };

describe('SupportStaffService access', () => {
  it('admits a listed, verified account', async () => {
    await expect(setup(verified).service.isStaff('u1')).resolves.toBe(true);
  });

  it.each([
    ['another address', { ...verified, email: 'someone@example.com' }, {}],
    ['an unverified address', { ...verified, emailVerifiedAt: null }, {}],
    ['production without email verification', verified, { EMAIL_VERIFICATION_REQUIRED: false }],
  ])('refuses %s', async (_name, user, env) => {
    const { service, prisma } = setup(user, env);
    await expect(service.list('u1', 'open')).rejects.toMatchObject({ status: 404 });
    expect(prisma.withSupportStaff).not.toHaveBeenCalled();
  });
});
