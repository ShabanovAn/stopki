import { Module } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { DigestAdminController } from './digest.admin.controller';
import { DigestService } from './digest.service';

@Module({
  controllers: [DigestAdminController],
  providers: [DigestService, AdminTokenGuard],
  exports: [DigestService],
})
export class DigestModule {}
