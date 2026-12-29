import { Module } from '@nestjs/common';
import { AiModule } from '@/modules/ai';
import { BillingModule } from '@/modules/billing';
import { BrandModule } from '@/modules/brand';
import { MemoryModule } from '@/modules/memory';
import { StudioModule } from '@/modules/studio';
import { StrategyController } from './strategy.controller';
import { StrategyRunner } from './strategy.runner';
import { StrategyScanner } from './strategy.scanner';
import { StrategyService } from './strategy.service';

@Module({
  imports: [AiModule, BillingModule, BrandModule, MemoryModule, StudioModule],
  controllers: [StrategyController],
  providers: [StrategyService, StrategyRunner, StrategyScanner],
})
export class StrategyModule {}
