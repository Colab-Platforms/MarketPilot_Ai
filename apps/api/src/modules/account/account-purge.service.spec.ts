import { AccountPurgeService } from './account-purge.service';

const cutoff = new Date('2027-01-30T00:00:00Z');

function setup(stillDue = true) {
  const tx = {
    $queryRaw: jest.fn(),
    workspace: { updateMany: jest.fn().mockResolvedValue({ count: stillDue ? 1 : 0 }), delete: jest.fn() },
    membership: { findMany: jest.fn().mockResolvedValue([{ user: { id: 'u1', email: 'a@b.co', name: 'A' } }]) },
    accountDeletion: { create: jest.fn() },
    outboxEvent: { deleteMany: jest.fn() },
    subscription: { deleteMany: jest.fn() },
    enterpriseInquiry: { deleteMany: jest.fn() },
    user: { deleteMany: jest.fn() },
    paymentOrder: { deleteMany: jest.fn() },
    creditLedgerEntry: { deleteMany: jest.fn() },
  };
  const prisma = {
    workspace: { findMany: jest.fn().mockResolvedValue([{ id: 'w1' }]) },
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  const email = { send: jest.fn().mockResolvedValue(undefined) };
  const media = { purge: jest.fn().mockResolvedValue(undefined) };
  return { service: new AccountPurgeService(prisma as never, email as never, media as never), prisma, tx, email, media };
}

describe('AccountPurgeService', () => {
  it('looks only for accounts deleted at least 30 days ago', async () => {
    const { service, prisma } = setup();
    await service.tick(new Date('2027-03-01T00:00:00Z'));
    expect(prisma.workspace.findMany.mock.calls[0][0].where).toEqual({ isDeleted: true, deletedAt: { lte: cutoff } });
  });

  it('removes the account and its people but keeps payment records', async () => {
    const { service, tx, media, email } = setup();
    await service.purge('w1', cutoff);
    expect(tx.workspace.delete).toHaveBeenCalledWith({ where: { id: 'w1' } });
    expect(tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['u1'] }, memberships: { none: {} } } });
    expect(tx.paymentOrder.deleteMany).not.toHaveBeenCalled();
    expect(tx.creditLedgerEntry.deleteMany).not.toHaveBeenCalled();
    expect(media.purge).toHaveBeenCalledWith('w1');
    expect(email.send).toHaveBeenCalled();
  });

  it('leaves an account restored after the scan', async () => {
    const { service, tx, media } = setup(false);
    await service.purge('w1', cutoff);
    expect(tx.workspace.delete).not.toHaveBeenCalled();
    expect(media.purge).not.toHaveBeenCalled();
  });
});
