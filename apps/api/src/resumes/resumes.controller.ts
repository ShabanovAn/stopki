import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { ResumesService } from './resumes.service';

const createResumeBody = z.object({
  title: z.string().trim().min(2).max(120),
  text: z.string().trim().min(50, 'Резюме минимум 50 символов').max(20_000),
});

const addVersionBody = z.object({
  text: z.string().trim().min(10).max(20_000),
  origin: z.enum(['user', 'ai']).default('user'),
  aiRunId: z.uuid().optional(),
});

@Controller({ version: '1', path: 'resumes' })
@UseGuards(JwtAuthGuard)
export class ResumesController {
  constructor(private readonly resumes: ResumesService) {}

  @Get()
  list(@CurrentUser() auth: AccessTokenPayload) {
    return this.resumes.list(auth.sub);
  }

  @Post()
  create(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(createResumeBody, body);
    return this.resumes.create(auth.sub, input);
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() auth: AccessTokenPayload) {
    return this.resumes.detail(auth.sub, id);
  }

  @Post(':id/versions')
  addVersion(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    const input = parseBody(addVersionBody, body);
    return this.resumes.addVersion(auth.sub, id, input);
  }
}
