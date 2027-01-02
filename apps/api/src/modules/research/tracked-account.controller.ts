import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ErrorCode, trackAccountSchema, trackingQuerySchema, type TrackAccountInput, type TrackingOverview } from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { BrandProfileService } from '@/modules/brand';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { TrackedAccountService } from './tracked-account.service';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);

@Controller('research/accounts')
export class TrackedAccountController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: BrandProfileService,
    private readonly accounts: TrackedAccountService,
  ) {}

  @Get()
  async overview(
    @CurrentAuth() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(trackingQuerySchema)) query: { days: number },
  ): Promise<TrackingOverview> {
    return this.accounts.overview(principal.workspaceId, await this.brandId(principal), query.days);
  }

  @Post()
  @HttpCode(204)
  async track(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(trackAccountSchema)) body: TrackAccountInput,
  ): Promise<void> {
    this.assertCanEdit(principal);
    await this.accounts.track(principal.workspaceId, await this.brandId(principal), body.username);
  }

  @Post(':id/refresh')
  @HttpCode(204)
  async refresh(@CurrentAuth() principal: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    this.assertCanEdit(principal);
    await this.accounts.refresh(principal.workspaceId, await this.brandId(principal), id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentAuth() principal: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    this.assertCanEdit(principal);
    await this.accounts.remove(principal.workspaceId, await this.brandId(principal), id);
  }

  private brandId(principal: AuthPrincipal): Promise<string> {
    return this.prisma.withTenant(principal.workspaceId, (tx) => this.profile.brandIdOf(tx, principal.workspaceId));
  }

  private assertCanEdit(principal: AuthPrincipal): void {
    if (!EDIT_ROLES.has(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only an owner, admin or manager can change tracked accounts', 403);
    }
  }
}
