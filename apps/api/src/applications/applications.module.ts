import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { CoverLettersController } from './cover-letters.controller';
import { CoverLettersService } from './cover-letters.service';

@Module({
  imports: [AuthModule],
  controllers: [ApplicationsController, CoverLettersController],
  providers: [ApplicationsService, CoverLettersService],
})
export class ApplicationsModule {}
