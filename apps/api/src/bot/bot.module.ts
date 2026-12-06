import { Module } from '@nestjs/common';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { BotAdminController } from './bot.admin.controller';
import { BotController } from './bot.controller';
import { DigestModule } from '../digest/digest.module';
import { BotService } from './bot.service';

@Module({
  imports: [DigestModule],
  controllers: [BotController, BotAdminController],
  providers: [BotService, AdminTokenGuard],
})
export class BotModule {}

