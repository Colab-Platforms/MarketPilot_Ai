import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import type { TenantTx } from '@/infra/prisma';
import { claimIdea, releaseClaims } from './idea-claims';

// Real PostgreSQL: runs only when IDEA_CLAIMS_TEST_DATABASE_URL points at a scratch database. It makes its own
// temporary schema with a copy of the claim columns, so no project table or migration is touched.
const url = process.env.IDEA_CLAIMS_TEST_DATABASE_URL;
const describePg = url ? describe : describe.skip;

describePg('idea claims on PostgreSQL', () => {
  const schema = `claims_test_${randomUUID().replace(/-/g, '')}`;
  let prisma: PrismaClient;

  // Runs the claim statement in its own transaction, against the temporary schema.
  const inTx = <T>(work: (tx: TenantTx) => Promise<T>): Promise<T> =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`);
      return work(tx as unknown as TenantTx);
    });

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url } } });
    await prisma.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    await prisma.$executeRawUnsafe(
      `CREATE TABLE "${schema}"."daily_idea" (id uuid PRIMARY KEY, status text NOT NULL DEFAULT 'new', claimed_by_plan_id uuid NULL)`,
    );
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(`DELETE FROM "${schema}"."daily_idea"`);
  });

  const insertIdea = async (status = 'new') => {
    const id = randomUUID();
    await prisma.$executeRawUnsafe(`INSERT INTO "${schema}"."daily_idea" (id, status) VALUES ('${id}', '${status}')`);
    return id;
  };

  it('ten plans racing for one idea: exactly one claim succeeds', async () => {
    const ideaId = await insertIdea();
    const plans = Array.from({ length: 10 }, () => randomUUID());
    const results = await Promise.all(plans.map((planId) => inTx((tx) => claimIdea(tx, planId, ideaId))));
    expect(results.filter(Boolean)).toHaveLength(1);
    const rows = await prisma.$queryRawUnsafe<{ claimed_by_plan_id: string }[]>(`SELECT claimed_by_plan_id FROM "${schema}"."daily_idea"`);
    expect(plans).toContain(rows[0]!.claimed_by_plan_id);
  });

  it('a claimed idea cannot be claimed by another plan until it is released', async () => {
    const ideaId = await insertIdea();
    const [a, b] = [randomUUID(), randomUUID()];
    expect(await inTx((tx) => claimIdea(tx, a, ideaId))).toBe(true);
    expect(await inTx((tx) => claimIdea(tx, b, ideaId))).toBe(false);
    await inTx((tx) => releaseClaims(tx, a));
    expect(await inTx((tx) => claimIdea(tx, b, ideaId))).toBe(true);
  });

  it('a claim does not mark the idea as used', async () => {
    const ideaId = await insertIdea();
    await inTx((tx) => claimIdea(tx, randomUUID(), ideaId));
    const rows = await prisma.$queryRawUnsafe<{ status: string }[]>(`SELECT status FROM "${schema}"."daily_idea" WHERE id = '${ideaId}'`);
    expect(rows[0]!.status).toBe('new');
  });

  it('a used or dismissed idea cannot be claimed', async () => {
    const used = await insertIdea('used');
    const dismissed = await insertIdea('dismissed');
    expect(await inTx((tx) => claimIdea(tx, randomUUID(), used))).toBe(false);
    expect(await inTx((tx) => claimIdea(tx, randomUUID(), dismissed))).toBe(false);
  });

  it('release frees only the ideas the plan holds', async () => {
    const mine = await insertIdea();
    const theirs = await insertIdea();
    const plan = randomUUID();
    await inTx((tx) => claimIdea(tx, plan, mine));
    await inTx((tx) => claimIdea(tx, randomUUID(), theirs));
    await inTx((tx) => releaseClaims(tx, plan));
    const rows = await prisma.$queryRawUnsafe<{ id: string; claimed_by_plan_id: string | null }[]>(`SELECT id, claimed_by_plan_id FROM "${schema}"."daily_idea"`);
    expect(rows.find((row) => row.id === mine)!.claimed_by_plan_id).toBeNull();
    expect(rows.find((row) => row.id === theirs)!.claimed_by_plan_id).not.toBeNull();
  });
});
