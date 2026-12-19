import type { PrismaService, TenantTx } from '@/infra/prisma';
import { LlmError } from '@/infra/llm-providers';
import { PlanScanner } from './plan.scanner';
import type { PlanRunner } from './plan.runner';

// A step that claims the plan, then runs the runner; the lease written in the last update is recorded.
function setup(advance: () => Promise<void>) {
  const leases: (Date | null)[] = [];
  const tx = {
    postPlan: {
      // The claim sets a status; the release that follows sets only the lease, and that is what is recorded.
      updateMany: jest.fn(async (args: { data: { status?: string; leaseUntil?: Date | null } }) => {
        if (args.data.status === undefined && 'leaseUntil' in args.data) leases.push(args.data.leaseUntil ?? null);
        return { count: 1 };
      }),
    },
  };
  const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx as unknown as TenantTx) } as unknown as PrismaService;
  const runner = { advance: jest.fn(advance), fail: jest.fn(async () => undefined) };
  const scanner = new PlanScanner(prisma, runner as unknown as PlanRunner);
  const step = (scanner as unknown as { step: (id: string, workspaceId: string, heldUntil: Date | null, status: string) => Promise<void> }).step.bind(scanner);
  return { step, leases, runner };
}

describe('PlanScanner.step: temporary failures', () => {
  it('a temporary failure holds the plan back until the backoff passes', async () => {
    const { step, leases } = setup(async () => {
      throw new LlmError('timeout', 'slow');
    });
    const before = Date.now();
    await step('p1', 'w1', null, 'queued');
    const until = leases.at(-1);
    expect(until).toBeInstanceOf(Date);
    expect(until!.getTime() - before).toBeGreaterThanOrEqual(29_000);
  });

  it('the wait doubles on each further temporary failure', async () => {
    const { step, leases } = setup(async () => {
      throw Object.assign(new Error('busy'), { code: 'P2034' });
    });
    await step('p2', 'w1', null, 'queued');
    await step('p2', 'w1', null, 'queued');
    const [first, second] = leases;
    expect(second!.getTime() - Date.now()).toBeGreaterThan(first!.getTime() - Date.now());
  });

  it('after the attempts run out, the plan is failed with a clear message', async () => {
    const { step, runner } = setup(async () => {
      throw new LlmError('upstream', 'down');
    });
    for (let i = 0; i < 8; i += 1) await step('p3', 'w1', null, 'queued');
    expect(runner.fail).toHaveBeenCalledWith('p3', 'w1', expect.stringContaining('kept failing'));
  });

  it('a failure that is not temporary is not held back, and is raised', async () => {
    const { step, leases } = setup(async () => {
      throw new Error('a real bug');
    });
    await expect(step('p4', 'w1', null, 'queued')).rejects.toThrow('a real bug');
    expect(leases.at(-1)).toBeNull();
  });

  it('a successful step clears the lease', async () => {
    const { step, leases } = setup(async () => undefined);
    await step('p5', 'w1', null, 'queued');
    expect(leases.at(-1)).toBeNull();
  });
});
