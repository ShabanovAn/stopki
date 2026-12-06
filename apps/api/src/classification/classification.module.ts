import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { ClassificationAdminController } from './classification.admin.controller';
import { ClassificationService } from './classification.service';

@Module({
  imports: [AiModule],
  controllers: [ClassificationAdminController],
  providers: [ClassificationService, AdminTokenGuard],
  exports: [ClassificationService],
})
export class ClassificationModule {}
