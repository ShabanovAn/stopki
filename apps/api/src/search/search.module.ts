import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PostgresSearchAdapter } from './postgres-search.adapter';
import { SearchController } from './search.controller';
import { SEARCH_PORT } from './search.port';
import { SearchService } from './search.service';

@Module({
  imports: [AuthModule],
  controllers: [SearchController],
  providers: [
    SearchService,
    { provide: SEARCH_PORT, useClass: PostgresSearchAdapter },
  ],
})
export class SearchModule {}
