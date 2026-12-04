import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { searchQuerySchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { SearchService } from './search.service';

@Controller({ version: '1' })
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get('search')
  @UseGuards(JwtAuthGuard)
  find(@Query() raw: Record<string, unknown>, @CurrentUser() auth: AccessTokenPayload) {
    const query = parseBody(searchQuerySchema, raw);
    return this.search.search(auth.sub, query);
  }
}
