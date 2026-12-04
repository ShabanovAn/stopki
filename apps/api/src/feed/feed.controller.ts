import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { recordSignalsSchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { FeedService } from './feed.service';

@Controller({ version: '1' })
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get('feed')
  @UseGuards(JwtAuthGuard)
  list(
    @CurrentUser() auth: AccessTokenPayload,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    const parsed = Number(limit ?? 20);
    const safeLimit = Number.isFinite(parsed) ? Math.min(50, Math.max(1, Math.trunc(parsed))) : 20;
    return this.feed.list(auth.sub, safeLimit, cursor);
  }

  @Post('feed/signals')
  @UseGuards(JwtAuthGuard)
  record(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(recordSignalsSchema, body);
    return this.feed.recordSignals(auth.sub, input.signals);
  }

  @Delete('feed/signals/:jobId')
  @UseGuards(JwtAuthGuard)
  undo(@Param('jobId') jobId: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.feed.undoSwipe(auth.sub, jobId);
  }
}
