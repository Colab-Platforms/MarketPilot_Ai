import { Module } from '@nestjs/common';
import { BrandModule } from '@/modules/brand';
import { MetaConnectionController, MetaConnectionService, MetaFlowSigner, MetaGraphClient, TokenCipher } from './meta';

@Module({
  imports: [BrandModule],
  controllers: [MetaConnectionController],
  providers: [MetaConnectionService, MetaFlowSigner, MetaGraphClient, TokenCipher],
  exports: [MetaConnectionService],
})
export class PublishingModule {}
