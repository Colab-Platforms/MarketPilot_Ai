import { Inject, Injectable } from '@nestjs/common';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaApiClient, CanvaApiError } from './canva-api.client';
import { canvaFailure } from './canva-errors';

export interface CanvaExportTiming {
  pollMs: number;
  maxPollMs: number;
  maxWaitMs: number;
}
export const CANVA_EXPORT_TIMING = Symbol('CANVA_EXPORT_TIMING');
export const DEFAULT_EXPORT_TIMING: CanvaExportTiming = { pollMs: 1_000, maxPollMs: 4_000, maxWaitMs: 60_000 };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

@Injectable()
export class CanvaExportService {
  constructor(
    private readonly canva: CanvaApiClient,
    @Inject(CANVA_EXPORT_TIMING) private readonly timing: CanvaExportTiming,
  ) {}

  // Exports the design as one PNG and returns Canva's temporary download address. The address expires after 24 hours,
  // so the caller downloads it straight away.
  async exportPng(accessToken: string, designId: string): Promise<string> {
    const jobId = await this.call(() => this.canva.startPngExport(accessToken, designId));
    const deadline = Date.now() + this.timing.maxWaitMs;
    let delay = this.timing.pollMs;
    for (;;) {
      const state = await this.call(() => this.canva.exportState(accessToken, jobId));
      if (state.status === 'success') return state.downloadUrl;
      if (state.status === 'failed') throw exportFailed(state.code);
      if (Date.now() + delay >= deadline) {
        throw new DomainError(ErrorCode.Internal, 'Canva is still preparing the design. Try again in a moment.', 504);
      }
      await sleep(delay);
      delay = Math.min(delay * 2, this.timing.maxPollMs);
    }
  }

  private async call<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (cause) {
      if (cause instanceof CanvaApiError && cause.code === 'multi_page') {
        throw new DomainError(ErrorCode.Validation, 'Only single-page designs can be saved to the Library', 422);
      }
      if (cause instanceof CanvaApiError) throw canvaFailure(cause);
      throw cause;
    }
  }
}

function exportFailed(code: string): DomainError {
  if (code === 'license_required') {
    return new DomainError(ErrorCode.Conflict, 'Exporting this design needs a Canva Pro plan', 409);
  }
  if (code === 'approval_required') {
    return new DomainError(ErrorCode.Conflict, 'This design needs Canva approval before it can be exported', 409);
  }
  return new DomainError(ErrorCode.Internal, 'Canva could not export the design. Try again.', 502);
}
