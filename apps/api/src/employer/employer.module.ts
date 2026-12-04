import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { CompaniesService } from './companies.service';
import { EmployerController, ModerationController } from './employer.controller';
import { EmployerJobsService } from './employer-jobs.service';
import { ModerationService } from './moderation.service';

@Module({
  imports: [AuthModule],
  controllers: [EmployerController, ModerationController],
  providers: [CompaniesService, EmployerJobsService, ModerationService, AdminTokenGuard],
  exports: [EmployerJobsService],
})
export class EmployerModule {}
