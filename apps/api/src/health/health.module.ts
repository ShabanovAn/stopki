import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { CACHE_PROBE, DB_PROBE, PrismaHealthProbe, RedisHealthProbe } from './probes';

@Module({
  controllers: [HealthController],
  providers: [
    HealthService,
    { provide: DB_PROBE, useClass: PrismaHealthProbe },
    { provide: CACHE_PROBE, useClass: RedisHealthProbe },
  ],
})
export class HealthModule {}
