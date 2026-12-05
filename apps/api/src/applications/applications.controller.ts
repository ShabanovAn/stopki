import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { applyInputSchema, applicationStatuses } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { ApplicationsService } from './applications.service';

const statusBody = z.object({ status: z.enum(applicationStatuses) });

const listQuery = z.object({
  type: z.enum(['internal', 'external']).optional(),
  status: z.enum(applicationStatuses).optional(),
});

@Controller({ version: '1' })
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('applications')
  @UseGuards(JwtAuthGuard)
  list(@Query() query: Record<string, string>, @CurrentUser() auth: AccessTokenPayload) {
    const filters = listQuery.parse({
      type: query.type || undefined,
      status: query.status || undefined,
    });
    return this.applications.list(auth.sub, filters);
  }

  @Post('jobs/:jobId/apply')
  @UseGuards(JwtAuthGuard)
  apply(
    @Param('jobId') jobId: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(applyInputSchema, body ?? {});
    return this.applications.apply(auth.sub, jobId, input);
  }

  @Post('applications/:id/confirm-manual')
  @UseGuards(JwtAuthGuard)
  confirm(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.applications.confirmManually(auth.sub, id);
  }

  @Patch('applications/:id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(statusBody, body);
    return this.applications.updateExternalStatus(auth.sub, id, input.status);
  }
}
