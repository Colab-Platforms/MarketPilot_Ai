import { Module } from '@nestjs/common';
import { SupportNotifier } from './support-notifier';
import { SupportStaffController } from './support-staff.controller';
import { SupportStaffService } from './support-staff.service';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  controllers: [SupportController, SupportStaffController],
  providers: [SupportService, SupportStaffService, SupportNotifier],
})
export class SupportModule {}
