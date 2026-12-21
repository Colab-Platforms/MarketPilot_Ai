import { Module } from '@nestjs/common';
import { AssetsModule } from '@/modules/assets';
import { AiModule } from '@/modules/ai';
import { BrandModule } from '@/modules/brand';
import { MemoryAgentTools, MemoryModule } from '@/modules/memory';
import { ProfileAgentTools, ProfileModule } from '@/modules/profile';
import { StudioAgentTools, StudioModule } from '@/modules/studio';
import { ConversationStore } from './conversations/conversation-store';
import { Summariser } from './conversations/summariser';
import { CopilotController } from './copilot/copilot.controller';
import { CopilotService } from './copilot/copilot.service';
import { RunDriver } from './copilot/run-driver';
import { ExecutionGate } from './runtime/execution-gate';
import { ExecutionService } from './runtime/execution.service';
import { BillingModule } from '@/modules/billing';
import { RunStore } from './runtime/run-store';
import { ToolRanker } from './runtime/tool-ranker';
import { ToolRegistry } from './runtime/tool-registry';
import { ToolRunner } from './runtime/tool-runner';

// Every module that contributes copilot tools is listed here (docs/COPILOT_AGENT.md section 2).
@Module({
  imports: [AiModule, AssetsModule, BillingModule, BrandModule, MemoryModule, ProfileModule, StudioModule],
  controllers: [CopilotController],
  providers: [
    {
      provide: ToolRegistry,
      inject: [MemoryAgentTools, ProfileAgentTools, StudioAgentTools],
      useFactory: (memory: MemoryAgentTools, profile: ProfileAgentTools, studio: StudioAgentTools) =>
        new ToolRegistry([memory, profile, studio]),
    },
    ToolRanker,
    ExecutionGate,
    ExecutionService,
    RunStore,
    ToolRunner,
    ConversationStore,
    Summariser,
    RunDriver,
    CopilotService,
  ],
})
export class AgentsModule {}
