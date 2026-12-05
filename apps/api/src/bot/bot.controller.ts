import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { BotService } from './bot.service';

@Controller({ version: '1', path: 'bot' })
export class BotController {
  constructor(private readonly bot: BotService) {}

  /** Вебхук Telegram: секрет в пути, чтобы не полагаться только на заголовок. */
  @Post('webhook/:secret')
  @HttpCode(200)
  handle(@Param('secret') secret: string, @Body() update: Record<string, unknown>) {
    return this.bot.handleUpdate(secret, update);
  }
}
