import { Body, Controller, HttpException, Param, Patch, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { parseBody } from '../common/parse-body';
import { ClassificationService } from './classification.service';

const correctBody = z.object({
  professionId: z.string().min(1).nullable().optional(),
  industryId: z.string().min(1).nullable().optional(),
});

@Controller({ version: '1', path: 'admin/jobs' })
@UseGuards(AdminTokenGuard)
export class ClassificationAdminController {
  constructor(private readonly classification: ClassificationService) {}

  @Patch(':id/classification')
  async correct(@Param('id') id: string, @Body() body: unknown) {
    const input = parseBody(correctBody, body);
    try {
      return await this.classification.correct(id, input, 'admin');
    } catch (error) {
      const code = error instanceof Error ? error.message : 'UNKNOWN';
      const status = code === 'JOB_NOT_FOUND' ? 404 : 400;
      throw new HttpException(
        {
          code,
          message:
            code === 'JOB_NOT_FOUND'
              ? 'Вакансия не найдена'
              : 'Профессия или отрасль не найдены',
        },
        status,
      );
    }
  }
}
