import { randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode, type DataDeletionStatus, type MetaDataDeletionResult, type MetaDeletionReceipt } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { parseSignedRequest } from './signed-request';

interface Doomed {
  id: string;
  brandId: string;
  platform: 'instagram' | 'facebook';
}

// Removes what we hold from Meta: the stored tokens and the engagement numbers read with them.
// Posts the owner wrote stay; they are the owner's content, and leave with the workspace.
@Injectable()
export class MetaDataDeletionService {
  private readonly logger = new Logger(MetaDataDeletionService.name);
  private readonly appSecret?: string;
  private readonly webOrigin: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.appSecret = config.get('META_APP_SECRET', { infer: true });
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  removeConnection(workspaceId: string, id: string): Promise<MetaDataDeletionResult> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const found = await tx.socialConnection.findFirst({ where: { id, workspaceId }, select: { id: true, brandId: true, platform: true } });
      if (!found) throw new DomainError(ErrorCode.NotFound, 'That account is not connected', 404);
      return this.purge(tx, workspaceId, [found]);
    });
  }

  removeWorkspace(workspaceId: string): Promise<MetaDataDeletionResult> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const all = await tx.socialConnection.findMany({ where: { workspaceId }, select: { id: true, brandId: true, platform: true } });
      return this.purge(tx, workspaceId, all);
    });
  }

  // Meta calls this when someone removes the app in their Facebook settings. The reply is the
  // receipt Meta shows them: a status page and a code.
  async handleMetaRequest(signedRequest: string): Promise<MetaDeletionReceipt> {
    const verified = this.appSecret ? parseSignedRequest(signedRequest, this.appSecret) : null;
    if (!verified) throw new DomainError(ErrorCode.Forbidden, 'The signed request is not valid', 403);

    // No tenant here: the request names a Facebook user, who may have connected in several workspaces.
    const owned = await this.prisma.socialConnection.findMany({
      where: { metaUserId: verified.userId },
      select: { id: true, workspaceId: true, brandId: true, platform: true },
    });
    const byWorkspace = new Map<string, Doomed[]>();
    for (const connection of owned) {
      byWorkspace.set(connection.workspaceId, [...(byWorkspace.get(connection.workspaceId) ?? []), connection]);
    }
    for (const [workspaceId, connections] of byWorkspace) {
      await this.prisma.withTenant(workspaceId, (tx) => this.purge(tx, workspaceId, connections));
    }

    const code = randomBytes(12).toString('base64url');
    await this.prisma.dataDeletionRequest.create({ data: { code, status: owned.length > 0 ? 'completed' : 'nothing_found' } });
    this.logger.log(`Meta data deletion handled: ${owned.length} connection(s) removed`);
    return { url: `${this.webOrigin}/data-deletion?code=${code}`, confirmation_code: code };
  }

  async statusOf(code: string): Promise<DataDeletionStatus> {
    const request = await this.prisma.dataDeletionRequest.findUnique({ where: { code } });
    if (!request) throw new DomainError(ErrorCode.NotFound, 'No deletion request has that code', 404);
    return { code: request.code, status: request.status, requestedAt: request.requestedAt.toISOString() };
  }

  private async purge(tx: TenantTx, workspaceId: string, doomed: Doomed[]): Promise<MetaDataDeletionResult> {
    if (doomed.length === 0) return { connectionsRemoved: 0, metricsRemoved: 0 };
    const removed = await tx.socialConnection.deleteMany({ where: { workspaceId, id: { in: doomed.map((d) => d.id) } } });

    // Metrics belong to a brand's platform, not to one account, so they go with the last account there.
    let metricsRemoved = 0;
    const brandPlatforms = new Map(doomed.map((d) => [`${d.brandId}:${d.platform}`, d]));
    for (const { brandId, platform } of brandPlatforms.values()) {
      const stillConnected = await tx.socialConnection.count({ where: { workspaceId, brandId, platform } });
      if (stillConnected > 0) continue;
      // Everything Meta told us about watched accounts was read with this brand's Instagram access.
      if (platform === 'instagram') await tx.trackedAccount.deleteMany({ where: { workspaceId, brandId } });
      const result = await tx.postMetric.deleteMany({ where: { workspaceId, target: { platform, post: { brandId } } } });
      metricsRemoved += result.count;
    }
    return { connectionsRemoved: removed.count, metricsRemoved };
  }
}
