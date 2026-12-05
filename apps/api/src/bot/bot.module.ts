import { Module } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { BotAdminController } from './bot.admin.controller';
import { BotController } from './bot.controller';
import { BotService } from './bot.service';

@Module({
  controllers: [BotController, BotAdminController],
  providers: [BotService, AdminTokenGuard],
})
export class BotModule {}
