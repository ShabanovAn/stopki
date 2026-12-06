import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { LLM_PROVIDER, type LlmProvider } from './provider.types';
import { MockProvider, OpenAiProvider } from './providers';

@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [
    AiService,
    OpenAiProvider,
    MockProvider,
    {
      provide: LLM_PROVIDER,
      inject: [ENV, OpenAiProvider, MockProvider],
      useFactory: (env: Env, openai: OpenAiProvider, mock: MockProvider): LlmProvider | null => {
        if (env.AI_PROVIDER === 'openai') {
          return openai;
        }
        if (env.AI_PROVIDER === 'mock') {
          return mock;
        }
        return null;
      },
    },
  ],
  exports: [AiService, LLM_PROVIDER],
})
export class AiModule {}

