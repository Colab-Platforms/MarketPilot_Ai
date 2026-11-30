import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import {
  ErrorCode,
  keepLearnedPreferenceSchema,
  type KeepLearnedPreference,
  type LearnedPreferenceList,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { BrandProfileService } from '@/modules/brand';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { MemoryService } from '@/modules/memory';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);

// What the Business Brain learned from the owner's feedback (ADR 0014): visible, and the owner
// can keep or remove each one.
@Controller('brand/learned')
export class LearnedController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: BrandProfileService,
    private readonly memory: MemoryService,
  ) {}

  @Get()
  async list(@CurrentAuth() principal: AuthPrincipal): Promise<LearnedPreferenceList> {
    return this.read(principal, await this.brandId(principal));
  }

  @Patch(':id')
  async keep(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(keepLearnedPreferenceSchema)) _body: KeepLearnedPreference,
  ): Promise<LearnedPreferenceList> {
    this.assertCanEdit(principal);
    const brandId = await this.brandId(principal);
    await this.memory.keepLearnedPreference(principal.workspaceId, brandId, principal.userId, id);
    return this.read(principal, brandId);
  }

  @Delete(':id')
  async remove(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<LearnedPreferenceList> {
    this.assertCanEdit(principal);
    const brandId = await this.brandId(principal);
    await this.memory.removeLearnedPreference(principal.workspaceId, brandId, principal.userId, id);
    return this.read(principal, brandId);
  }

  private async read(principal: AuthPrincipal, brandId: string): Promise<LearnedPreferenceList> {
    return { preferences: await this.memory.learnedPreferences(principal.workspaceId, brandId) };
  }

  private brandId(principal: AuthPrincipal): Promise<string> {
    return this.prisma.withTenant(principal.workspaceId, (tx) => this.profile.brandIdOf(tx, principal.workspaceId));
  }

  private assertCanEdit(principal: AuthPrincipal): void {
    if (!EDIT_ROLES.has(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only an owner, admin or manager can change what was learned', 403);
    }
  }
}
