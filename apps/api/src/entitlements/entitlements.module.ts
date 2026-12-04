import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { EntitlementsAdminController, EntitlementsController } from './entitlements.controller';
import { EntitlementsService } from './entitlements.service';

@Module({
  imports: [AuthModule],
  controllers: [EntitlementsController, EntitlementsAdminController],
  providers: [EntitlementsService, AdminTokenGuard],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}
