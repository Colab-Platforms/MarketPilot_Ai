import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '@/infra/prisma';
import { AUTH_LIMITS, AuthThrottleService } from './auth-throttle.service';

interface Row {
  id: string;
  keyHash: string;
  createdAt: Date;
}

function build() {
  let rows: Row[] = [];
  let next = 0;
  const authAttempt = {
    deleteMany: async ({ where }: { where: { createdAt?: { lt: Date }; keyHash?: { in: string[] } } }) => {
      rows = rows.filter((row) =>
        where.createdAt ? row.createdAt >= where.createdAt.lt : !where.keyHash?.in.includes(row.keyHash),
      );
    },
    create: async ({ data }: { data: { keyHash: string } }) => {
      const row = { id: String(next++), keyHash: data.keyHash, createdAt: new Date() };
      rows.push(row);
      return row;
    },
    count: async ({ where }: { where: { keyHash: string } }) => rows.filter((r) => r.keyHash === where.keyHash).length,
    delete: async ({ where }: { where: { id: string } }) => {
      rows = rows.filter((row) => row.id !== where.id);
    },
  };
  const config = { get: () => 'secret' } as unknown as ConfigService<never, true>;
  return new AuthThrottleService({ authAttempt } as unknown as PrismaService, config);
}

const email = 'owner@example.com';

async function exhaust(throttle: AuthThrottleService, ip: string) {
  for (let i = 0; i < AUTH_LIMITS.login.pair!; i += 1) await throttle.attempt('login', email, ip);
}

describe('AuthThrottleService', () => {
  it('refuses the attempt after the limit', async () => {
    const throttle = build();
    await exhaust(throttle, '1.1.1.1');
    await expect(throttle.attempt('login', email, '1.1.1.1')).rejects.toMatchObject({ status: 429 });
  });

  it('does not lock the owner out on another network', async () => {
    const throttle = build();
    await exhaust(throttle, '1.1.1.1');
    await expect(throttle.attempt('login', email, '2.2.2.2')).resolves.toBeUndefined();
  });

  it('starts over after a success', async () => {
    const throttle = build();
    await exhaust(throttle, '1.1.1.1');
    await throttle.succeeded('login', email, '1.1.1.1');
    await expect(throttle.attempt('login', email, '1.1.1.1')).resolves.toBeUndefined();
  });
});
