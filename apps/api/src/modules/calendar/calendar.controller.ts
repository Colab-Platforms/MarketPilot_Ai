import { Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import {
  calendarQuerySchema,
  createPostSchema,
  ErrorCode,
  postVersionSchema,
  rejectPostSchema,
  schedulePostSchema,
  suggestCaptionSchema,
  updatePostSchema,
  type Calendar,
  type CaptionSuggestions,
  type CalendarQuery,
  type CreatePost,
  type Post as CalendarPost,
  type PostVersion,
  type ReadyToSchedule,
  type RejectPost,
  type SchedulePost,
  type SuggestCaption,
  type UpdatePost,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { CalendarReadService } from './calendar-read.service';
import { CaptionService } from './caption.service';
import { PostsService } from './posts.service';

@Controller()
export class CalendarController {
  constructor(
    private readonly reads: CalendarReadService,
    private readonly posts: PostsService,
    private readonly captions: CaptionService,
  ) {}

  @Get('calendar')
  range(
    @CurrentAuth() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(calendarQuerySchema)) query: CalendarQuery,
  ): Promise<Calendar> {
    return this.reads.range(principal.workspaceId, query);
  }

  @Get('calendar/ready')
  ready(@CurrentAuth() principal: AuthPrincipal): Promise<ReadyToSchedule> {
    return this.reads.ready(principal.workspaceId);
  }

  @Post('posts')
  create(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(createPostSchema)) body: CreatePost,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<CalendarPost> {
    if (!key || key.length > 200) {
      throw new DomainError(ErrorCode.Validation, 'An Idempotency-Key header is required', 400);
    }
    return this.posts.create(principal, body, key);
  }

  @HttpCode(200)
  @Post('posts/caption')
  caption(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(suggestCaptionSchema)) body: SuggestCaption,
  ): Promise<CaptionSuggestions> {
    return this.captions.suggest(principal, body);
  }

  @Patch('posts/:id')
  update(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updatePostSchema)) body: UpdatePost,
  ): Promise<CalendarPost> {
    return this.posts.update(principal, id, body);
  }

  @Put('posts/:id/schedule')
  schedule(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(schedulePostSchema)) body: SchedulePost,
  ): Promise<CalendarPost> {
    return this.posts.schedule(principal, id, body);
  }

  @HttpCode(200)
  @Post('posts/:id/unschedule')
  unschedule(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(postVersionSchema)) body: PostVersion,
  ): Promise<CalendarPost> {
    return this.posts.unschedule(principal, id, body.version);
  }

  @HttpCode(200)
  @Post('posts/:id/approve')
  approve(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(postVersionSchema)) body: PostVersion,
  ): Promise<CalendarPost> {
    return this.posts.approve(principal, id, body.version);
  }

  @HttpCode(200)
  @Post('posts/:id/reject')
  reject(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(rejectPostSchema)) body: RejectPost,
  ): Promise<CalendarPost> {
    return this.posts.reject(principal, id, body);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  remove(@CurrentAuth() principal: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    return this.posts.remove(principal, id);
  }
}
