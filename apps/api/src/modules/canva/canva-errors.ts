import { Logger } from '@nestjs/common';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaApiError } from './canva-api.client';

const logger = new Logger('CanvaApi');

// Maps a Canva failure to the reason the member sees. Only the reason and status are logged, never a token or a body.
export function canvaFailure(cause: CanvaApiError): DomainError {
  logger.warn(`Canva request failed: ${cause.message}`);
  if (cause.reason === 'rate_limited') {
    return new DomainError(ErrorCode.RateLimited, 'Canva is busy. Try again in a minute.', 429);
  }
  if (cause.reason === 'rejected' && (cause.status === 401 || cause.status === 403)) {
    return new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409);
  }
  return new DomainError(ErrorCode.Internal, 'Canva did not respond. Try again in a moment.', 502);
}

export async function canvaCall<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (cause) {
    if (cause instanceof CanvaApiError) throw canvaFailure(cause);
    throw cause;
  }
}
