import type { AuthPrincipal } from '@/modules/identity';
import { AccountDeletionService } from './account-deletion.service';

const principal: AuthPrincipal = { userId: 'u1', workspaceId: 'w1', role: 'owner', sessionId: 's1', emailVerified: true };
const now = new Date('2027-01-01T00:00:00Z');

function setup() {
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: 'u1', email: 'a@b.co', name: 'A' }) },
    workspace: { update: jest.fn(), delete: jest.fn() },
    authSession: { updateMany: jest.fn() },
    $transaction: jest.fn(async (work: unknown[]) => work),
  };
  const codes = { send: jest.fn(), consume: jest.fn() };
  const email = { send: jest.fn().mockResolvedValue(undefined) };
  return { service: new AccountDeletionService(prisma as never, codes as never, email as never), prisma, codes, email };
}

describe('AccountDeletionService', () => {
  it('refuses anyone but the owner', async () => {
    const { service, prisma, codes } = setup();
    await expect(service.delete({ ...principal, role: 'admin' }, '123456')).rejects.toMatchObject({ status: 403 });
    expect(codes.consume).not.toHaveBeenCalled();
    expect(prisma.workspace.update).not.toHaveBeenCalled();
  });

  it('changes nothing when the code is wrong', async () => {
    const { service, prisma, codes } = setup();
    codes.consume.mockRejectedValue(new Error('bad code'));
    await expect(service.delete(principal, '000000')).rejects.toThrow('bad code');
    expect(prisma.workspace.update).not.toHaveBeenCalled();
  });

  it('marks the workspace, signs everyone out and removes nothing yet', async () => {
    const { service, prisma, email } = setup();
    await service.delete(principal, '123456', now);
    expect(prisma.workspace.update).toHaveBeenCalledWith({ where: { id: 'w1' }, data: { isDeleted: true, deletedAt: now } });
    expect(prisma.authSession.updateMany).toHaveBeenCalledWith({ where: { workspaceId: 'w1', revokedAt: null }, data: { revokedAt: now } });
    expect(prisma.workspace.delete).not.toHaveBeenCalled();
    expect(email.send).toHaveBeenCalled();
  });
});
