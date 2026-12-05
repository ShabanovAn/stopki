import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import {
  createCompanySchema,
  employerStatuses,
  moderationDecisionSchema,
  vacancyInputSchema,
} from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { parseBody } from '../common/parse-body';
import { CompaniesService } from './companies.service';
import { EmployerJobsService } from './employer-jobs.service';
import { ModerationService } from './moderation.service';

const applicationStatusBody = z.object({ status: z.enum(employerStatuses) });

@Controller({ version: '1', path: 'employer' })
@UseGuards(JwtAuthGuard)
export class EmployerController {
  constructor(
    private readonly companies: CompaniesService,
    private readonly jobs: EmployerJobsService,
  ) {}

  @Get('state')
  state(@CurrentUser() auth: AccessTokenPayload) {
    return this.companies.getState(auth.sub);
  }

  @Post('companies')
  createCompany(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(createCompanySchema, body);
    return this.companies.create(auth.sub, input);
  }

  @Get('jobs')
  listJobs(@CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.list(auth.sub);
  }

  @Post('jobs')
  createJob(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(vacancyInputSchema, body);
    return this.jobs.create(auth.sub, input);
  }

  @Get('jobs/:id')
  detail(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.detail(auth.sub, id);
  }

  @Patch('jobs/:id')
  updateJob(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(vacancyInputSchema, body);
    return this.jobs.update(auth.sub, id, input);
  }

  @Post('jobs/:id/close')
  closeJob(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.close(auth.sub, id);
  }

  @Get('jobs/:id/applications')
  applications(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.applications(auth.sub, id);
  }

  @Get('jobs/:id/events')
  events(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.jobs.events(auth.sub, id);
  }

  @Patch('applications/:id/status')
  updateApplicationStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(applicationStatusBody, body);
    return this.jobs.updateApplicationStatus(auth.sub, id, input.status);
  }
}

@Controller({ version: '1', path: 'admin/moderation' })
@UseGuards(AdminTokenGuard)
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('queue')
  queue() {
    return this.moderation.queue();
  }

  @Post(':jobId/approve')
  approve(@Param('jobId') jobId: string) {
    return this.moderation.approve(jobId);
  }

  @Post(':jobId/reject')
  reject(@Param('jobId') jobId: string, @Body() body: unknown) {
    const input = parseBody(moderationDecisionSchema, body ?? {});
    return this.moderation.reject(jobId, input.reason);
  }
}
