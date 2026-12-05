import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { BotService } from './bot.service';

@Controller({ version: '1', path: 'admin/bot' })
@UseGuards(AdminTokenGuard)
export class BotAdminController {
  constructor(private readonly bot: BotService) {}

  @Post('webhook')
  register() {
    return this.bot.registerWebhook();
  }

  @Get('webhook')
  info() {
    return this.bot.webhookInfo();
  }
}
