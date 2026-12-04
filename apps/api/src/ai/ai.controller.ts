import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { AiService } from './ai.service';

const resumeTextBody = z.object({
  text: z.string().trim().min(50, 'Резюме минимум 50 символов').max(8_000),
});

const adaptBody = resumeTextBody.extend({ jobId: z.uuid() });

const coverLetterBody = z.object({
  jobId: z.uuid(),
  tone: z.string().trim().max(40).optional(),
});

@Controller({ version: '1' })
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('ai/usage')
  usage(@CurrentUser() auth: AccessTokenPayload) {
    return this.ai.usage(auth.sub);
  }

  @Post('ai/resume/parse')
  parse(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(resumeTextBody, body);
    return this.ai.parseResume(auth.sub, input.text);
  }

  @Post('ai/resume/adapt')
  adapt(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(adaptBody, body);
    return this.ai.adaptResume(auth.sub, input.text, input.jobId);
  }

  @Post('ai/cover-letter')
  coverLetter(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(coverLetterBody, body);
    return this.ai.coverLetter(auth.sub, input.jobId, input.tone);
  }
}
