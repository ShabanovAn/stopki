import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AiModule } from './ai/ai.module';
import { ApplicationsModule } from './applications/applications.module';
import { AuthModule } from './auth/auth.module';
import { BotModule } from './bot/bot.module';
import { AppConfigModule } from './config/config.module';
import { FavoritesModule } from './favorites/favorites.module';
import { FeedModule } from './feed/feed.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { MetricsInterceptor } from './metrics/metrics.interceptor';
import { MetricsModule } from './metrics/metrics.module';
import { EmployerModule } from './employer/employer.module';
import { EntitlementsModule } from './entitlements/entitlements.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfilesModule } from './profiles/profiles.module';
import { RedisModule } from './redis/redis.module';
import { ResumesModule } from './resumes/resumes.module';
import { SearchModule } from './search/search.module';
import { SourcesModule } from './sources/sources.module';
import { TaxonomyModule } from './taxonomy/taxonomy.module';
import { DigestModule } from './digest/digest.module';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    ProfilesModule,
    FeedModule,
    SearchModule,
    FavoritesModule,
    JobsModule,
    ApplicationsModule,
    SourcesModule,
    EmployerModule,
    ResumesModule,
    AiModule,
    EntitlementsModule,
    MetricsModule,
    BotModule,
    TaxonomyModule,
    DigestModule,
  ],
  providers: [{ provide: APP_INTERCEPTOR, useClass: MetricsInterceptor }],
})
export class AppModule {}

