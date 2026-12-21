import { Module } from '@nestjs/common';
import { BillingModule } from '@/modules/billing';
import { BrandModule } from '@/modules/brand';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';
import { SellbirdClient } from './sellbird.client';

@Module({
  imports: [BillingModule, BrandModule],
  controllers: [LeadsController],
  providers: [LeadsService, SellbirdClient],
})
export class LeadsModule {}
