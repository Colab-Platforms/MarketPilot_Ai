import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ideasQuerySchema, type DailyIdea, type IdeasResponse } from '@marketpilot/contracts';
import { ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { IdeasService } from './ideas.service';

@Controller('studio/ideas')
export class IdeasController {
  constructor(private readonly ideas: IdeasService) {}

  // Today's ideas. Poll while the batch is queued or running.
  @Get()
  today(
    @CurrentAuth() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(ideasQuerySchema)) query: { kind: 'post' | 'reel' },
  ): Promise<IdeasResponse> {
    return this.ideas.today(principal, query.kind);
  }

  // Retries today's failed batch of one kind; owner or admin only.
  @Post('rebuild')
  @HttpCode(200)
  rebuild(
    @CurrentAuth() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(ideasQuerySchema)) query: { kind: 'post' | 'reel' },
  ): Promise<{ requeued: number }> {
    return this.ideas.rebuildFailed(principal, query.kind);
  }

  @Post(':id/use')
  @HttpCode(200)
  use(@CurrentAuth() principal: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<DailyIdea> {
    return this.ideas.use(principal, id);
  }

  @Post(':id/dismiss')
  @HttpCode(200)
  dismiss(@CurrentAuth() principal: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<DailyIdea> {
    return this.ideas.dismiss(principal, id);
  }
}
