import { Module } from '@nestjs/common';
import { IdentityModule } from '@/modules/identity';
import { AccountController } from './account.controller';
import { AccountDeletionService } from './account-deletion.service';
import { AccountPurgeService } from './account-purge.service';
import { MediaPurgeService } from './media-purge.service';

@Module({
  imports: [IdentityModule],
  controllers: [AccountController],
  providers: [AccountDeletionService, AccountPurgeService, MediaPurgeService],
})
export class AccountModule {}
