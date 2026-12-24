import { AccountRestoreService } from './account-restore.service';

function setup(count: number) {
  const prisma = { workspace: { updateMany: jest.fn().mockResolvedValue({ count }) } };
  const email = { send: jest.fn().mockResolvedValue(undefined) };
  return { prisma, email, service: new AccountRestoreService(prisma as never, email as never) };
}

const user = { email: 'a@b.co', name: 'A' };

describe('AccountRestoreService', () => {
  it('takes the deletion back and tells the owner', async () => {
    const { service, prisma, email } = setup(1);
    await service.restore(user, 'w1');
    expect(prisma.workspace.updateMany).toHaveBeenCalledWith({
      where: { id: 'w1', isDeleted: true },
      data: { isDeleted: false, deletedAt: null },
    });
    expect(email.send).toHaveBeenCalled();
  });

  it('refuses when the account is already gone', async () => {
    const { service, email } = setup(0);
    await expect(service.restore(user, 'w1')).rejects.toMatchObject({ status: 403 });
    expect(email.send).not.toHaveBeenCalled();
  });
});
