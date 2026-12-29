import { Module } from '@nestjs/common';
import { AiModule } from '@/modules/ai';
import { BillingModule } from '@/modules/billing';
import { BrandModule } from '@/modules/brand';
import { BusinessResearcher } from './business-researcher';
import { CompetitorDiscoveryService } from './competitors/competitor-discovery.service';
import { CompetitorResearchService } from './competitors/competitor-research.service';
import { CompetitorService } from './competitors/competitor.service';
import { CrawlerPort } from './crawler/crawler.port';
import { HttpFetcher } from './crawler/http-fetcher';
import { EmbeddingService } from './embedding.service';
import { ExampleIndex } from './examples/example-index';
import { EntityIndexer } from './entities/entity-indexer';
import { ContextBuilder } from './context/context-builder';
import { IdeaContextReader } from './context/idea-context';
import { ReelContextReader } from './context/reel-context';
import { VisualContextReader } from './context/visual-context';
import { Retriever } from './retrieval/retriever';
import { StrategyStore } from '../strategy/strategy.store';
import { ProfileSuggester } from './profile-suggester';
import { ScanReviewService } from './scan-review.service';
import { ScanService } from './scan.service';
import { WebsiteScanner } from './website-scanner';

@Module({
  imports: [BrandModule, AiModule, BillingModule],
  providers: [
    { provide: CrawlerPort, useFactory: (): CrawlerPort => new HttpFetcher() },
    { provide: WebsiteScanner, useFactory: (crawler: CrawlerPort) => new WebsiteScanner(crawler), inject: [CrawlerPort] },
    ProfileSuggester,
    BusinessResearcher,
    EmbeddingService,
    EntityIndexer,
    ExampleIndex,
    Retriever,
    ContextBuilder,
    VisualContextReader,
    ReelContextReader,
    IdeaContextReader,
    ScanService,
    ScanReviewService,
    CompetitorService,
    CompetitorDiscoveryService,
    CompetitorResearchService,
    StrategyStore,
  ],
  exports: [
    ScanService,
    ScanReviewService,
    CompetitorService,
    CompetitorDiscoveryService,
    CompetitorResearchService,
    EmbeddingService,
    EntityIndexer,
    ExampleIndex,
    Retriever,
    ContextBuilder,
    VisualContextReader,
    ReelContextReader,
    IdeaContextReader,
    StrategyStore,
  ],
})
export class KnowledgeModule {}
