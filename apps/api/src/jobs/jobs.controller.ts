import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { JobsService } from './jobs.service';

@Controller({ version: '1' })
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('jobs/:id')
  @UseGuards(JwtAuthGuard)
  detail(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.detail(auth.sub, id);
  }

  @Post('jobs/:id/view')
  @UseGuards(JwtAuthGuard)
  view(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.recordView(auth.sub, id);
  }
}
