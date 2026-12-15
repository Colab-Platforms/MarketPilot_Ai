import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import { setPlannerSchema, type Planner, type SetPlanner } from '@marketpilot/contracts';
import { ZodValidationPipe } from '@/common';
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
}
