import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { FeedService } from './feed.service';

@Controller({ version: '1' })
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get('feed')
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() auth: AccessTokenPayload, @Query('limit') limit?: string) {
    const parsed = Number(limit ?? 20);
    const safeLimit = Number.isFinite(parsed) ? Math.min(50, Math.max(1, Math.trunc(parsed))) : 20;
    return this.feed.list(auth.sub, safeLimit);
  }
}
