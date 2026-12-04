import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { HhConnector } from './hh/hh.connector';
import { IngestQueue } from './ingest.queue';
import { CONNECTORS, IngestService } from './ingest.service';
import { SourcesAdminController } from './sources.admin.controller';

@Module({
  imports: [RedisModule],
  controllers: [SourcesAdminController],
  providers: [
    HhConnector,
    IngestService,
    IngestQueue,
    AdminTokenGuard,
    {
      provide: CONNECTORS,
      inject: [HhConnector],
      useFactory: (hh: HhConnector) => new Map([[hh.slug, hh]]),
    },
  ],
  exports: [IngestService],
})
export class SourcesModule {}

