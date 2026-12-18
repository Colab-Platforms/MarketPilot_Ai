import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import {
  ErrorCode,
  createPlanSchema,
  planVersionSchema,
  setPlannerSchema,
  updatePlanItemSchema,
  type CreatePlan,
  type Planner,
  type PlanVersion,
  type SetPlanner,
  type UpdatePlanItem,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { PlannerService } from './planner.service';

@Controller('planner')
export class PlannerController {
  constructor(private readonly planner: PlannerService) {}

  // Poll while the run is queued or running.
  @Get()
  read(@CurrentAuth() principal: AuthPrincipal): Promise<Planner> {
    return this.planner.read(principal);
  }

  @Post('week')
  @HttpCode(200)
  week(@CurrentAuth() principal: AuthPrincipal): Promise<Planner> {
    return this.planner.planWeek(principal);
  }

  @Put()
  set(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(setPlannerSchema)) body: SetPlanner,
  ): Promise<Planner> {
    return this.planner.setEnabled(principal, body.enabled);
  }

  // Creates a configured plan. The Idempotency-Key header makes a retried request return the same plan.
  @Post('plans')
  create(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(createPlanSchema)) body: CreatePlan,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<Planner> {
    if (!key || key.length > 200) {
      throw new DomainError(ErrorCode.Validation, 'An Idempotency-Key header is required', 400);
    }
    return this.planner.createPlan(principal, body, key);
  }

  @Patch('plans/:id/items/:itemId')
  updateItem(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body(new ZodValidationPipe(updatePlanItemSchema)) body: UpdatePlanItem,
  ): Promise<Planner> {
    return this.planner.updateItem(principal, id, itemId, body);
  }

  @HttpCode(200)
  @Post('plans/:id/confirm')
  confirm(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(planVersionSchema)) body: PlanVersion,
  ): Promise<Planner> {
    return this.planner.confirmPlan(principal, id, body.version);
  }

  @HttpCode(200)
  @Post('plans/:id/cancel')
  cancel(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(planVersionSchema)) body: PlanVersion,
  ): Promise<Planner> {
    return this.planner.cancelPlan(principal, id, body.version);
  }
}
