import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { ResumesService, type UploadedResumeFile } from './resumes.service';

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

  @Post(':id/files')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadFile(
    @Param('id') id: string,
    @UploadedFile() file: UploadedResumeFile,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    return this.resumes.uploadFile(auth.sub, id, file);
  }

  @Get(':id/files/:fileId')
  async downloadFile(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() auth: AccessTokenPayload,
    @Res() res: Response,
  ) {
    const file = await this.resumes.downloadFile(auth.sub, id, fileId);
    res
      .type(file.mimeType)
      .setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`)
      .send(file.buffer);
  }

  @Delete(':id/files/:fileId')
  deleteFile(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() auth: AccessTokenPayload,
  ) {
    return this.resumes.deleteFile(auth.sub, id, fileId);
  }
}
