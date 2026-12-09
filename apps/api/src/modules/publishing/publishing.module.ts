import { Module } from '@nestjs/common';
import { BrandModule } from '@/modules/brand';
import { MetaConnectionController, MetaConnectionService, MetaFlowSigner, MetaGraphClient, TokenCipher } from './meta';
import { FacebookPublisher, InstagramPublisher, MetaPublishApi, PublishScanner, PublishService } from './publish';

@Module({
  imports: [BrandModule],
  controllers: [MetaConnectionController],
  providers: [
    MetaConnectionService,
    MetaFlowSigner,
    MetaGraphClient,
    TokenCipher,
    MetaPublishApi,
    FacebookPublisher,
    InstagramPublisher,
    PublishService,
    PublishScanner,
  ],
  exports: [MetaConnectionService],
})
export class PublishingModule {}
