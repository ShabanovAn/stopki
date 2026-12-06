import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { JobsService } from './jobs.service';

@Controller({ version: '1', path: 'admin/jobs' })
@UseGuards(AdminTokenGuard)
export class AdminJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post(':id/verify')
  verify(@Param('id') id: string) {
    return this.jobs.verify(id);
  }
}
