import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { MediaStoragePort, workspaceFolders } from '@/infra/storage';
import { PrismaService } from '@/infra/prisma';

const TICK_MS = 15 * 60_000;
// Uploads and AI jobs still running at deletion can write a file late, so the folders are
// emptied again this long afterwards before the deletion counts as finished.
export const SETTLE_MS = 60 * 60_000;

@Injectable()
export class MediaPurgeService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MediaPurgeService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: MediaStoragePort,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.storage.isAvailable()) return;
    this.timer = setInterval(() => void this.finishPending(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async purge(workspaceId: string): Promise<void> {
    if (!this.storage.isAvailable()) return;
    for (const folder of workspaceFolders(workspaceId)) await this.storage.deleteFolder(folder);
  }

  async finishPending(now: Date = new Date()): Promise<void> {
    const pending = await this.prisma.accountDeletion.findMany({
      where: { mediaPurgedAt: null, requestedAt: { lte: new Date(now.getTime() - SETTLE_MS) } },
      orderBy: { requestedAt: 'asc' },
      take: 20,
    });
    for (const { id, workspaceId } of pending) {
      try {
        await this.purge(workspaceId);
        await this.prisma.accountDeletion.update({ where: { id }, data: { mediaPurgedAt: now } });
      } catch (error) {
        this.logger.warn(`Media purge failed (${error instanceof Error ? error.message : 'unknown'})`);
      }
    }
  }
}
