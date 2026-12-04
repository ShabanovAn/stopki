import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { favoriteNoteSchema } from '@stopki/shared';
import { z } from 'zod';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { FavoritesService } from './favorites.service';

const jobIdSchema = z.uuid();

function parseJobId(raw: string): string {
  const result = jobIdSchema.safeParse(raw);
  if (!result.success) {
    throw new BadRequestException({ code: 'INVALID_JOB_ID', message: 'Некорректный идентификатор вакансии' });
  }
  return result.data;
}

@Controller({ version: '1' })
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get('favorites')
  @UseGuards(JwtAuthGuard)
  list(
    @CurrentUser() auth: AccessTokenPayload,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    const parsed = Number(limit ?? 20);
    const safeLimit = Number.isFinite(parsed) ? Math.min(50, Math.max(1, Math.trunc(parsed))) : 20;
    return this.favorites.list(auth.sub, safeLimit, cursor);
  }

  @Post('favorites/:jobId')
  @UseGuards(JwtAuthGuard)
  add(@Param('jobId') jobId: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.favorites.add(auth.sub, parseJobId(jobId));
  }

  @Delete('favorites/:jobId')
  @UseGuards(JwtAuthGuard)
  remove(@Param('jobId') jobId: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.favorites.remove(auth.sub, parseJobId(jobId));
  }

  @Patch('favorites/:jobId')
  @UseGuards(JwtAuthGuard)
  updateNote(
    @Param('jobId') jobId: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(favoriteNoteSchema, body);
    return this.favorites.updateNote(auth.sub, parseJobId(jobId), input.note);
  }
}
