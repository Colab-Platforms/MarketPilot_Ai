import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ErrorCode,
  approveStrategySchema,
  editStrategySchema,
  strategyIntakeSchema,
  type ApproveStrategy,
  type EditStrategy,
  type StrategyIntake,
  type StrategyIntakeResponse,
  type StrategyResponse,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { StrategyService } from './strategy.service';

@Controller('strategy')
export class StrategyController {
  constructor(private readonly strategy: StrategyService) {}

  // Poll while the draft is generating.
  @Get()
  view(@CurrentAuth() principal: AuthPrincipal): Promise<StrategyResponse> {
    return this.strategy.view(principal);
  }

  @Get('intake')
  intake(@CurrentAuth() principal: AuthPrincipal): Promise<StrategyIntakeResponse> {
    return this.strategy.intake(principal);
  }

  @Post()
  @HttpCode(202)
  build(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(strategyIntakeSchema)) body: StrategyIntake,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<StrategyResponse> {
    if (!key?.trim()) throw new DomainError(ErrorCode.Validation, 'An Idempotency-Key header is required', 400);
    return this.strategy.build(principal, body, key.trim().slice(0, 100));
  }

  @Post('revise')
  @HttpCode(200)
  revise(@CurrentAuth() principal: AuthPrincipal): Promise<StrategyResponse> {
    return this.strategy.revise(principal);
  }

  @Patch(':id')
  edit(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(editStrategySchema)) body: EditStrategy,
  ): Promise<StrategyResponse> {
    return this.strategy.edit(principal, id, body);
  }

  @Post(':id/approve')
  @HttpCode(200)
  approve(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(approveStrategySchema)) body: ApproveStrategy,
  ): Promise<StrategyResponse> {
    return this.strategy.approve(principal, id, body);
  }
}
