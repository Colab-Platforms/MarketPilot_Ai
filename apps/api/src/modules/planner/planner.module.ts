import { Module } from '@nestjs/common';
import { AiModule } from '@/modules/ai';
import { BrandModule } from '@/modules/brand';
import { CalendarModule, CaptionService, PostsService } from '@/modules/calendar';
import { StudioModule, IdeasService, ImageGenerationService } from '@/modules/studio';
import { PlanFormatRegistry } from './plan-format.registry';
import { ImagePlanHandler } from './handlers/image-plan.handler';
import { PlanRunner } from './plan.runner';
import { PlanScanner } from './plan.scanner';
import { PlannerController } from './planner.controller';
import { PlannerService } from './planner.service';

// Every content format is a handler listed here; the planner and scheduler never name a format.
@Module({
  imports: [AiModule, BrandModule, CalendarModule, StudioModule],
  controllers: [PlannerController],
  providers: [
    PlannerService,
    PlanRunner,
    PlanScanner,
    {
      provide: ImagePlanHandler,
      inject: [IdeasService, ImageGenerationService, CaptionService, PostsService],
      useFactory: (ideas, images, captions, posts) => new ImagePlanHandler(ideas, images, captions, posts),
    },
    {
      provide: PlanFormatRegistry,
      inject: [ImagePlanHandler],
      useFactory: (image: ImagePlanHandler) => new PlanFormatRegistry([image]),
    },
  ],
})
export class PlannerModule {}
