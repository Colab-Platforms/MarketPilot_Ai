import { Prisma } from '@prisma/client';
import { splitSpend } from './credit-ledger';

const d = (n: number | string) => new Prisma.Decimal(n);
const show = (parts: ReturnType<typeof splitSpend>) => parts.map((p) => `${p.bucket}:${p.amount.toString()}`);

describe('splitSpend', () => {
  it('spends plan credits before bought credits', () => {
    expect(show(splitSpend({ plan: d(10), topup: d(50) }, d(4)))).toEqual(['plan:4']);
    expect(show(splitSpend({ plan: d(3), topup: d(50) }, d(4)))).toEqual(['plan:3', 'topup:1']);
  });

  it('records an overshoot as plan debt instead of losing it', () => {
    expect(show(splitSpend({ plan: d(0.5), topup: d(0) }, d(2)))).toEqual(['plan:2']);
  });

  it('skips empty buckets', () => {
    expect(show(splitSpend({ plan: d(0), topup: d(5) }, d(2)))).toEqual(['topup:2']);
  });
});
