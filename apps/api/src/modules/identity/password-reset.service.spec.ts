import type { PrismaService } from '@/infra/prisma';
import type { EmailOtpService } from './email-otp.service';
import type { PasswordService } from './password.service';
import { PasswordResetService } from './password-reset.service';
import type { RefreshSessionService } from './refresh-session.service';

const input = { email: 'owner@example.com', code: '123456', password: 'a-new-password' };

function build(user: object | null, consume = jest.fn(async () => undefined)) {
  const update = jest.fn(async () => undefined);
  const send = jest.fn(async () => undefined);
  const revokeAllForUser = jest.fn(async () => undefined);
  const service = new PasswordResetService(
    { user: { findUnique: jest.fn(async () => user), update } } as unknown as PrismaService,
    { hash: jest.fn(async () => 'hashed') } as unknown as PasswordService,
    { send, consume } as unknown as EmailOtpService,
    { revokeAllForUser } as unknown as RefreshSessionService,
  );
  return { service, update, send, revokeAllForUser };
}

describe('PasswordResetService', () => {
  it('sends nothing for an unknown address', async () => {
    const { service, send } = build(null);
    await service.request(input.email);
    expect(send).not.toHaveBeenCalled();
  });

  it('sets the password and signs out every device', async () => {
    const { service, update, revokeAllForUser } = build({ id: 'u1', emailVerifiedAt: null });
    await service.reset(input);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ passwordHash: 'hashed' }) }),
    );
    expect(revokeAllForUser).toHaveBeenCalledWith('u1');
  });

  it('changes nothing when the code is wrong', async () => {
    const wrong = jest.fn(async () => {
      throw new Error('bad code');
    });
    const { service, update } = build({ id: 'u1', emailVerifiedAt: null }, wrong);
    await expect(service.reset(input)).rejects.toThrow('bad code');
    expect(update).not.toHaveBeenCalled();
  });
});
