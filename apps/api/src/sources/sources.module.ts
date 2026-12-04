import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import type { Connector } from './connector.types';
import { HhConnector } from './hh/hh.connector';
import { IngestQueue } from './ingest.queue';
import { CONNECTORS, IngestService } from './ingest.service';
import { SourcesAdminController } from './sources.admin.controller';
import { TrudvsemConnector } from './trudvsem/trudvsem.connector';

@Module({
  imports: [RedisModule],
  controllers: [SourcesAdminController],
  providers: [
    HhConnector,
    TrudvsemConnector,
    IngestService,
    IngestQueue,
    AdminTokenGuard,
    {
      provide: CONNECTORS,
      inject: [HhConnector, TrudvsemConnector],
      useFactory: (hh: HhConnector, trudvsem: TrudvsemConnector): Map<string, Connector> => {
        const connectors = new Map<string, Connector>();
        connectors.set(hh.slug, hh);
        connectors.set(trudvsem.slug, trudvsem);
        return connectors;
      },
    },
  ],
  exports: [IngestService],
})
export class SourcesModule {}

