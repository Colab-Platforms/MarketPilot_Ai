import { Module } from '@nestjs/common';
import { BrandModule } from '@/modules/brand';
import { PublishingModule } from '@/modules/publishing';
import { TrackedAccountController } from './tracked-account.controller';
import { TrackedAccountService } from './tracked-account.service';
import { TrackingScanner } from './tracking.scanner';

@Module({
  imports: [BrandModule, PublishingModule],
  controllers: [TrackedAccountController],
  providers: [TrackedAccountService, TrackingScanner],
})
export class ResearchModule {}
