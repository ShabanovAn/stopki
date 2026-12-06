import { Module } from '@nestjs/common';
import { ClassificationModule } from '../classification/classification.module';
import { RedisModule } from '../redis/redis.module';
import { AdminTokenGuard } from '../common/admin-token.guard';
import type { Connector } from './connector.types';
import { HhConnector } from './hh/hh.connector';
import { IngestQueue } from './ingest.queue';
import { CONNECTORS, IngestService } from './ingest.service';
import { SourcesAdminController } from './sources.admin.controller';
import { TelegramChannelConnector } from './telegram/telegram.connector';
import { TrudvsemConnector } from './trudvsem/trudvsem.connector';

@Module({
  imports: [RedisModule, ClassificationModule],
  controllers: [SourcesAdminController],
  providers: [
    HhConnector,
    TrudvsemConnector,
    TelegramChannelConnector,
    IngestService,
    IngestQueue,
    AdminTokenGuard,
    {
      provide: CONNECTORS,
      inject: [HhConnector, TrudvsemConnector, TelegramChannelConnector],
      useFactory: (
        hh: HhConnector,
        trudvsem: TrudvsemConnector,
        telegram: TelegramChannelConnector,
      ): Map<string, Connector> => {
        const connectors = new Map<string, Connector>();
        connectors.set(hh.slug, hh);
        connectors.set(trudvsem.slug, trudvsem);
        connectors.set(telegram.slug, telegram);
        return connectors;
      },
    },
  ],
  exports: [IngestService],
})
export class SourcesModule {}


