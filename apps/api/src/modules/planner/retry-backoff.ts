import { LlmError } from '@/infra/llm-providers';

// Prisma codes for a database that is briefly unreachable, busy or out of connections. The request
// may succeed if it is tried again later; nothing about the plan itself is wrong.
const TRANSIENT_DB_CODES = new Set(['P1001', 'P1002', 'P2024', 'P2028', 'P2034']);
// Model failures that come and go. A refused or invalid answer is not one of these.
const TRANSIENT_AI_REASONS = new Set(['upstream', 'rate_limited', 'timeout', 'unavailable']);

export function isTransientError(error: unknown): boolean {
  if (error instanceof LlmError) return TRANSIENT_AI_REASONS.has(error.reason);
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  return typeof code === 'string' && TRANSIENT_DB_CODES.has(code);
}

// Exponential delay per key (a plan), kept in this process. It resets when a step succeeds, and gives
// up after `maxAttempts` consecutive transient failures.
export class RetryBackoff {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly baseMs = 30_000,
    private readonly maxMs = 10 * 60_000,
    private readonly maxAttempts = 8,
  ) {}

  // The delay before the next try, or null when the key has used up its attempts.
  next(key: string): number | null {
    const count = (this.failures.get(key) ?? 0) + 1;
    if (count >= this.maxAttempts) {
      this.failures.delete(key);
      return null;
    }
    this.failures.set(key, count);
    return Math.min(this.maxMs, this.baseMs * 2 ** (count - 1));
  }

  reset(key: string): void {
    this.failures.delete(key);
  }
}
