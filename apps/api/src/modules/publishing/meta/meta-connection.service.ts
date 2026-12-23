import { Injectable } from '@nestjs/common';
import { ErrorCode, type Connection, type ConnectionList, type MetaDataDeletionResult, type WorkspaceRole } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { BrandProfileService } from '@/modules/brand';
import { MetaGraphClient, type MetaPage } from './meta-graph.client';
import { MetaDataDeletionService } from './meta-data-deletion.service';
import { MetaFlowSigner, FLOW_TTL_SECONDS, type MetaFlow } from './meta-flow';
import { TokenCipher } from './token-cipher';

const CONNECT_ROLES: ReadonlySet<WorkspaceRole> = new Set(['owner', 'admin', 'manager']);

export interface ConnectActor {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

const unavailable = () => new DomainError(ErrorCode.Internal, 'Facebook and Instagram connection is not set up on this server', 503);

@Injectable()
export class MetaConnectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
    private readonly graph: MetaGraphClient,
    private readonly flows: MetaFlowSigner,
    private readonly cipher: TokenCipher,
    private readonly deletion: MetaDataDeletionService,
  ) {}

  get enabled(): boolean {
    return this.graph.enabled && this.cipher.enabled;
  }

  async list(workspaceId: string): Promise<ConnectionList> {
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.socialConnection.findMany({ where: { workspaceId }, orderBy: [{ platform: 'asc' }, { name: 'asc' }] }),
    );
    const connections: Connection[] = rows.map((row) => ({
      id: row.id,
      platform: row.platform,
      name: row.name,
      username: row.username,
      pictureUrl: row.pictureUrl,
      status: row.status,
      connectedAt: row.createdAt.toISOString(),
    }));
    return { available: this.enabled, connections };
  }

  async begin(actor: ConnectActor): Promise<{ url: string; cookie: string; maxAgeMs: number }> {
    if (!CONNECT_ROLES.has(actor.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Your role cannot connect accounts', 403);
    }
    if (!this.enabled) throw unavailable();
    const brandId = await this.prisma.withTenant(actor.workspaceId, (tx) =>
      this.profiles.brandIdOf(tx, actor.workspaceId),
    );
    const { state, cookie } = await this.flows.sign({ workspaceId: actor.workspaceId, brandId, userId: actor.userId });
    return { url: this.graph.loginUrl(state), cookie, maxAgeMs: FLOW_TTL_SECONDS * 1000 };
  }

  // Returns how many accounts were saved. Zero means the login worked but no Page was shared.
  async complete(code: string, flow: MetaFlow): Promise<number> {
    if (!this.enabled) throw unavailable();
    const userToken = await this.graph.extendUserToken(await this.graph.exchangeCode(code));
    const [pages, scopes, metaUserId] = await Promise.all([
      this.graph.listPages(userToken),
      this.graph.grantedScopes(userToken),
      this.graph.userId(userToken),
    ]);
    await this.prisma.withTenant(flow.workspaceId, async (tx) => {
      for (const page of pages) {
        for (const account of this.accountsOf(page)) {
          const data = {
            pageId: page.id,
            name: account.name,
            username: account.username,
            pictureUrl: account.pictureUrl,
            encryptedToken: this.cipher.encrypt(page.accessToken),
            scopes,
            expiresAt: null,
            status: 'connected' as const,
            connectedByUserId: flow.userId,
            metaUserId,
          };
          await tx.socialConnection.upsert({
            where: { brandId_platform_externalId: { brandId: flow.brandId, platform: account.platform, externalId: account.externalId } },
            create: { ...data, workspaceId: flow.workspaceId, brandId: flow.brandId, platform: account.platform, externalId: account.externalId },
            update: data,
          });
        }
      }
    });
    return pages.length;
  }

  async disconnect(actor: ConnectActor, id: string): Promise<void> {
    this.assertCanManage(actor, 'disconnect accounts');
    await this.deletion.removeConnection(actor.workspaceId, id);
  }

  // Everything we hold from Meta for this workspace: tokens and engagement numbers.
  async deleteMetaData(actor: ConnectActor): Promise<MetaDataDeletionResult> {
    this.assertCanManage(actor, 'delete this data');
    return this.deletion.removeWorkspace(actor.workspaceId);
  }

  private assertCanManage(actor: ConnectActor, action: string): void {
    if (!CONNECT_ROLES.has(actor.role)) throw new DomainError(ErrorCode.Forbidden, `Your role cannot ${action}`, 403);
  }

  private accountsOf(page: MetaPage) {
    const facebook = { platform: 'facebook' as const, externalId: page.id, name: page.name, username: null, pictureUrl: page.pictureUrl };
    if (!page.instagram) return [facebook];
    const { id, username, pictureUrl } = page.instagram;
    return [facebook, { platform: 'instagram' as const, externalId: id, name: username ?? page.name, username, pictureUrl }];
  }
}
