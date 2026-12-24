import { randomUUID } from 'node:crypto';
import { PrismaService } from '@/infra/prisma';
import type { AuthPrincipal } from '@/modules/identity';
import { AccountPurgeService } from './account-purge.service';

// Real PostgreSQL: runs only when ACCOUNT_DELETION_TEST_DATABASE_URL points at a scratch database
// with every migration applied. Cascades and row-level security cannot be proven with mocks.
const url = process.env.ACCOUNT_DELETION_TEST_DATABASE_URL;
const describePg = url ? describe : describe.skip;

describePg('account deletion and help desk isolation on PostgreSQL', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = new PrismaService({ datasources: { db: { url } } } as never);
    await prisma.$connect();
  });

  afterAll(() => prisma.$disconnect());

  async function seed() {
    const user = await prisma.user.create({ data: { email: `${randomUUID()}@example.com`, name: 'Owner' } });
    const workspace = await prisma.workspace.create({ data: { name: 'Shop' } });
    const workspaceId = workspace.id;
    const userId = user.id;
    await prisma.membership.create({ data: { workspaceId, userId, role: 'owner' } });
    await prisma.withTenant(workspaceId, async (tx) => {
      const brand = await tx.brand.create({ data: { workspaceId, name: 'Shop' } });
      const brandId = brand.id;
      const conversation = await tx.conversation.create({ data: { workspaceId, brandId, userId, title: 'Hi' } });
      await tx.copilotMessage.create({ data: { workspaceId, conversationId: conversation.id, role: 'user', content: 'x' } as never });
      await tx.post.create({ data: { workspaceId, brandId, caption: 'x', createdByUserId: userId } as never });
      await tx.subscription.create({ data: { workspaceId, planCode: 'starter', periodStart: new Date(), periodEnd: new Date() } });
      await tx.creditLedgerEntry.create({ data: { workspaceId, bucket: 'plan', kind: 'grant', delta: 20, idempotencyKey: 'g' } });
      await tx.supportTicket.create({
        data: { workspaceId, userId, category: 'question', subject: 'Help', messages: { create: { workspaceId, author: 'customer', body: 'x' } } },
      });
    });
    const principal: AuthPrincipal = { userId, workspaceId, role: 'owner', sessionId: randomUUID(), emailVerified: true };
    return { principal, userId, workspaceId };
  }

  const remaining = async (workspaceId: string, userId: string) => ({
    workspace: await prisma.workspace.count({ where: { id: workspaceId } }),
    user: await prisma.user.count({ where: { id: userId } }),
    brand: await prisma.brand.count({ where: { workspaceId } }),
    message: await prisma.copilotMessage.count({ where: { workspaceId } }),
    post: await prisma.post.count({ where: { workspaceId } }),
    ticket: await prisma.supportTicket.count({ where: { workspaceId } }),
    supportMessage: await prisma.supportMessage.count({ where: { workspaceId } }),
    subscription: await prisma.subscription.count({ where: { workspaceId } }),
    ledger: await prisma.creditLedgerEntry.count({ where: { workspaceId } }),
  });

  it('removes one workspace completely, keeps its ledger and leaves the other alone', async () => {
    const gone = await seed();
    const kept = await seed();
    const service = new AccountPurgeService(prisma, { send: async () => undefined } as never, { purge: async () => undefined } as never);
    await prisma.workspace.update({ where: { id: gone.workspaceId }, data: { isDeleted: true, deletedAt: new Date(0) } });

    await service.purge(gone.workspaceId, new Date());

    await expect(remaining(gone.workspaceId, gone.userId)).resolves.toEqual({
      workspace: 0, user: 0, brand: 0, message: 0, post: 0, ticket: 0, supportMessage: 0, subscription: 0, ledger: 1,
    });
    await expect(remaining(kept.workspaceId, kept.userId)).resolves.toEqual({
      workspace: 1, user: 1, brand: 1, message: 1, post: 1, ticket: 1, supportMessage: 1, subscription: 1, ledger: 1,
    });
  });

  it('shows one workspace only its own tickets, and support staff all of them', async () => {
    const first = await seed();
    const second = await seed();
    const ids = [first.workspaceId, second.workspaceId];

    const own = await prisma.withTenant(first.workspaceId, (tx) => tx.supportTicket.findMany({ where: { workspaceId: { in: ids } } }));
    const all = await prisma.withSupportStaff((tx) => tx.supportTicket.findMany({ where: { workspaceId: { in: ids } } }));
    const brands = await prisma.withSupportStaff((tx) => tx.brand.count({ where: { workspaceId: { in: ids } } }));

    expect(own.map((t) => t.workspaceId)).toEqual([first.workspaceId]);
    expect(all).toHaveLength(2);
    expect(brands).toBe(0);
  });
});
