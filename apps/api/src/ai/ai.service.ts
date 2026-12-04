import {
  BadGatewayException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  parsedResumeSchema,
  type AiDraft,
  type AiUsage,
} from '@stopki/shared';
import type { Job, Prisma } from '@prisma/client';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.module';
import { buildAdaptMessages, buildCoverLetterMessages, buildParseMessages } from './prompts';
import { LLM_PROVIDER, type AiTool, type LlmMessage, type LlmProvider } from './provider.types';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LLM_PROVIDER) private readonly provider: LlmProvider | null,
    @Inject(ENV) private readonly env: Env,
  ) {}

  isEnabled(): boolean {
    return this.provider !== null && this.env.AI_PROVIDER !== 'disabled';
  }

  async usage(userId: string): Promise<AiUsage> {
    const entitlement = await this.prisma.userEntitlement.findUnique({
      where: { userId },
      include: { plan: true },
    });

    const plan = entitlement?.plan ?? (await this.prisma.plan.findUnique({ where: { code: 'free' } }));
    const limits = plan?.limits;
    const limit =
      limits && typeof limits === 'object' && !Array.isArray(limits) && typeof limits.aiRequestsPerMonth === 'number'
        ? limits.aiRequestsPerMonth
        : 10;

    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const used = await this.prisma.aiRun.count({
      where: { userId, status: 'ok', createdAt: { gte: monthStart } },
    });

    return { used, limit, plan: entitlement?.planCode ?? 'free' };
  }

  async parseResume(userId: string, text: string): Promise<AiDraft> {
    const result = await this.runTool(userId, 'resume_parse', buildParseMessages(text), {
      chars: text.length,
    });

    const parsed = parsedResumeSchema.safeParse(extractJson(result.text));
    if (!parsed.success) {
      throw new BadGatewayException({
        code: 'AI_INVALID_OUTPUT',
        message: 'AI вернул неожиданный формат, попробуйте ещё раз',
      });
    }

    return { ...result, tool: 'resume_parse', parsed: parsed.data };
  }

  async adaptResume(userId: string, text: string, jobId: string): Promise<AiDraft> {
    const job = await this.requireJob(jobId);
    const result = await this.runTool(userId, 'resume_adapt', buildAdaptMessages(text, job), {
      jobId,
      chars: text.length,
    });

    return { ...result, tool: 'resume_adapt', parsed: null };
  }

  async coverLetter(userId: string, jobId: string, tone?: string): Promise<AiDraft> {
    const job = await this.requireJob(jobId);
    const result = await this.runTool(userId, 'cover_letter', buildCoverLetterMessages(job, tone), {
      jobId,
    });

    return { ...result, tool: 'cover_letter', parsed: null };
  }

  private async requireJob(jobId: string): Promise<Job> {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }
    return job;
  }

  private async runTool(
    userId: string,
    tool: AiTool,
    messages: LlmMessage[],
    inputRef: Prisma.InputJsonObject,
  ): Promise<Omit<AiDraft, 'tool' | 'parsed'>> {
    const provider = this.provider;
    if (!provider || !this.isEnabled()) {
      throw new ServiceUnavailableException({
        code: 'AI_DISABLED',
        message: 'AI-помощник не настроен: нужен AI_PROVIDER и ключ провайдера',
      });
    }

    const usage = await this.usage(userId);
    if (usage.used >= usage.limit) {
      throw new HttpException(
        {
          code: 'AI_LIMIT_REACHED',
          message: `Лимит AI-запросов исчерпан (${usage.used}/${usage.limit}). PRO увеличит лимит.`,
        },
        429,
      );
    }

    const startedAt = Date.now();

    try {
      const response = await provider.complete({ tool, messages });
      const run = await this.prisma.aiRun.create({
        data: {
          userId,
          tool,
          provider: response.provider,
          model: response.model,
          status: 'ok',
          promptTokens: response.promptTokens ?? null,
          completionTokens: response.completionTokens ?? null,
          latencyMs: Date.now() - startedAt,
          inputRef,
          outputRef: { content: response.content.slice(0, 4000) },
        },
      });

      return {
        runId: run.id,
        text: response.content.trim(),
        provider: response.provider,
        model: response.model,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'неизвестная ошибка';

      await this.prisma.aiRun.create({
        data: {
          userId,
          tool,
          provider: provider.name,
          model: provider.model,
          status: 'error',
          latencyMs: Date.now() - startedAt,
          error: message.slice(0, 500),
          inputRef,
        },
      });

      throw new BadGatewayException({
        code: 'AI_PROVIDER_ERROR',
        message: 'AI-провайдер недоступен, попробуйте позже',
      });
    }
  }
}

function extractJson(content: string): unknown {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}
