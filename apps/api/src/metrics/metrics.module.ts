import { Global, Module } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { MetricsController } from './metrics.controller';
import { MetricsService } from './metrics.service';

@Global()
@Module({
  controllers: [MetricsController],
  providers: [MetricsService, AdminTokenGuard],
  exports: [MetricsService],
})
export class MetricsModule {}
