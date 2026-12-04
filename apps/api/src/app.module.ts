import { Module } from '@nestjs/common';
import { ApplicationsModule } from './applications/applications.module';
import { AuthModule } from './auth/auth.module';
import { AppConfigModule } from './config/config.module';
import { FavoritesModule } from './favorites/favorites.module';
import { FeedModule } from './feed/feed.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { EmployerModule } from './employer/employer.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfilesModule } from './profiles/profiles.module';
import { RedisModule } from './redis/redis.module';
import { SearchModule } from './search/search.module';
import { SourcesModule } from './sources/sources.module';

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
  ],
})
export class AppModule {}
