import { Module } from '@nestjs/common';
import { AiModule } from '@/modules/ai';
import { BillingModule } from '@/modules/billing';
import { BrandModule } from '@/modules/brand';
import { MemoryModule } from '@/modules/memory';
import { CalendarReadService } from './calendar-read.service';
import { CalendarController } from './calendar.controller';
import { CaptionService } from './caption.service';
import { PostsService } from './posts.service';

@Module({
  imports: [AiModule, BillingModule, BrandModule, MemoryModule],
  controllers: [CalendarController],
  providers: [CalendarReadService, CaptionService, PostsService],
  exports: [CalendarReadService, CaptionService, PostsService],
})
export class CalendarModule {}
