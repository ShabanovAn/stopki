import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { applyInputSchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { ApplicationsService } from './applications.service';

@Controller({ version: '1' })
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('applications')
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() auth: AccessTokenPayload) {
    return this.applications.list(auth.sub);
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
}
