import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { DigestService } from './digest.service';

@Controller({ version: '1', path: 'admin/digest' })
@UseGuards(AdminTokenGuard)
export class DigestAdminController {
  constructor(private readonly digest: DigestService) {}

  /** Cron в 9:00 МСК дергает этот эндпоинт. */
  @Post('run')
  @HttpCode(200)
  run(@Body() _body: unknown) {
    return this.digest.run();
  }
}
