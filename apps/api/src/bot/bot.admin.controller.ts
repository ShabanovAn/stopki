import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { parseBody } from '../common/parse-body';
import { BotService } from './bot.service';

const sendBody = z.object({ chatId: z.union([z.number().int(), z.string()]) });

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

  @Get('me')
  me() {
    return this.bot.me();
  }

  @Post('webhook/delete')
  deleteWebhook() {
    return this.bot.deleteWebhook();
  }

  @Get('updates')
  updates() {
    return this.bot.updates();
  }

  @Post('send-start')
  sendStart(@Body() body: unknown) {
    const input = parseBody(sendBody, body);
    return this.bot.sendStartTo(input.chatId);
  }

  @Post('menu')
  setMenu() {
    return this.bot.setMenuButton();
  }

  @Get('menu')
  menu() {
    return this.bot.menuButton();
  }
}
