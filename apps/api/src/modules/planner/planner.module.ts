import { Module } from '@nestjs/common';
import { AiModule } from '@/modules/ai';
import { BrandModule } from '@/modules/brand';
import { CalendarModule } from '@/modules/calendar';
import { StudioModule } from '@/modules/studio';
import { PlanRunner } from './plan.runner';
import { PlanScanner } from './plan.scanner';
import { PlannerController } from './planner.controller';
import { PlannerService } from './planner.service';

@Module({
  imports: [AiModule, BrandModule, CalendarModule, StudioModule],
  controllers: [PlannerController],
  providers: [PlannerService, PlanRunner, PlanScanner],
})
export class PlannerModule {}
