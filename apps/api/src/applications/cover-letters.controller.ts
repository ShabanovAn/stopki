import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { coverLetterInputSchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { CoverLettersService } from './cover-letters.service';

@Controller({ version: '1', path: 'cover-letters' })
@UseGuards(JwtAuthGuard)
export class CoverLettersController {
  constructor(private readonly letters: CoverLettersService) {}

  @Get()
  list(@CurrentUser() auth: AccessTokenPayload) {
    return this.letters.list(auth.sub);
  }

  @Post()
  create(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(coverLetterInputSchema, body);
    return this.letters.create(auth.sub, input);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.letters.remove(auth.sub, id);
  }
}
