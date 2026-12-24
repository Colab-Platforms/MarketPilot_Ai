import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';

export type ThrottledAction = 'login' | 'register' | 'forgot' | 'reset';

interface Limit {
  // Attempts on one address from one network.
  pair?: number;
  // Attempts on one address from anywhere. Higher than `pair`, so a stranger cannot easily lock an owner out.
  email: number;
  // Attempts from one network across all addresses. Generous: many shops share one mobile network address.
  ip: number;
}

export const AUTH_WINDOW_MINUTES = 15;

export const AUTH_LIMITS: Record<ThrottledAction, Limit> = {
  login: { pair: 5, email: 20, ip: 100 },
  register: { email: 5, ip: 30 },
  forgot: { email: 5, ip: 30 },
  reset: { pair: 10, email: 20, ip: 100 },
};

const tooMany = () =>
  new DomainError(ErrorCode.RateLimited, `Too many attempts. Try again in ${AUTH_WINDOW_MINUTES} minutes.`, 429, {
    retryAfterSeconds: AUTH_WINDOW_MINUTES * 60,
  });

@Injectable()
export class AuthThrottleService {
  private readonly pepper: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.pepper = `auth-attempt:${config.get('JWT_REFRESH_SECRET', { infer: true })}`;
  }

  // Counts this attempt before it runs, so parallel guesses cannot slip past the limit.
  async attempt(action: ThrottledAction, email: string, ip: string | null): Promise<void> {
    const since = new Date(Date.now() - AUTH_WINDOW_MINUTES * 60_000);
    await this.prisma.authAttempt.deleteMany({ where: { createdAt: { lt: since } } });

    for (const { key, limit } of this.buckets(action, email, ip)) {
      const row = await this.prisma.authAttempt.create({ data: { keyHash: key } });
      const used = await this.prisma.authAttempt.count({ where: { keyHash: key, createdAt: { gte: since } } });
      if (used <= limit) continue;
      // A refused attempt is not counted, so waiting out the window always works.
      await this.prisma.authAttempt.delete({ where: { id: row.id } });
      throw tooMany();
    }
  }

  // A success clears the address's own counters. The network counter stays.
  async succeeded(action: ThrottledAction, email: string, ip: string | null): Promise<void> {
    const keys = [this.hash(`${action}:email:${email}`), this.hash(`${action}:pair:${email}:${ip}`)];
    await this.prisma.authAttempt.deleteMany({ where: { keyHash: { in: keys } } });
  }

  private buckets(action: ThrottledAction, email: string, ip: string | null): Array<{ key: string; limit: number }> {
    const limit = AUTH_LIMITS[action];
    const buckets: Array<{ key: string; limit: number }> = [];
    if (ip && limit.pair) buckets.push({ key: this.hash(`${action}:pair:${email}:${ip}`), limit: limit.pair });
    if (ip) buckets.push({ key: this.hash(`${action}:ip:${ip}`), limit: limit.ip });
    buckets.push({ key: this.hash(`${action}:email:${email}`), limit: limit.email });
    return buckets;
  }

  private hash(value: string): string {
    return createHmac('sha256', this.pepper).update(value).digest('hex');
  }
}
