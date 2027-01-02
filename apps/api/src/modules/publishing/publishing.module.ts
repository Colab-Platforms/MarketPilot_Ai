import { Module } from '@nestjs/common';
import { BrandModule } from '@/modules/brand';
import { MetaConnectionController, MetaConnectionService, MetaDataDeletionService, MetaFlowSigner, MetaGraphClient, TokenCipher, InstagramDiscoveryService } from './meta';
import { FacebookInsights, InstagramInsights, MetricsScanner, MetricsService } from './insights';
import { FacebookPublisher, InstagramPublisher, MetaPublishApi, PublishScanner, PublishService } from './publish';

@Module({
  imports: [BrandModule],
  controllers: [MetaConnectionController],
  providers: [
    MetaConnectionService,
    MetaDataDeletionService,
    MetaFlowSigner,
    MetaGraphClient,
    TokenCipher,
    InstagramDiscoveryService,
    MetaPublishApi,
    FacebookPublisher,
    InstagramPublisher,
    PublishService,
    PublishScanner,
    FacebookInsights,
    InstagramInsights,
    MetricsService,
    MetricsScanner,
  ],
  exports: [MetaConnectionService, InstagramDiscoveryService],
})
export class PublishingModule {}
