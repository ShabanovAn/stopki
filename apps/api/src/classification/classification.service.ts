import { Inject, Injectable } from '@nestjs/common';
import {
  INDUSTRY_NAMES_RU,
  PROFESSION_NAMES_RU,
} from '@stopki/shared';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.module';
import { LLM_PROVIDER, type LlmProvider } from '../ai/provider.types';
import { classifyByRules, type RuleInput } from './classification.rules';

export interface ClassificationInput extends RuleInput {
  sourceSlug: string;
  sourceCategory?: string | null;
}

export interface ClassificationResult {
  professionId: string | null;
  industryId: string | null;
  professionConfidence: number;
  industryConfidence: number;
  source: 'trudvsem' | 'rules' | 'ai' | 'manual';
}

@Injectable()
export class ClassificationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LLM_PROVIDER) private readonly provider: LlmProvider | null,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async classify(input: ClassificationInput): Promise<ClassificationResult | null> {
    if (input.sourceCategory) {
      const mapping = await this.prisma.classificationMapping.findUnique({
        where: {
          source_sourceValue: { source: input.sourceSlug, sourceValue: input.sourceCategory },
        },
      });

      if (mapping && (mapping.professionId || mapping.industryId)) {
        return {
          professionId: mapping.professionId,
          industryId: mapping.industryId,
          professionConfidence: mapping.confidence,
          industryConfidence: mapping.confidence,
          source: 'trudvsem',
        };
      }
    }

    const rules = classifyByRules(input);
    if (rules.professionConfidence >= 0.8 && rules.industryId !== null) {
      return toRulesResult(rules);
    }

    if (this.env.aiClassificationEnabled && this.provider) {
      const ai = await this.classifyWithAi(input);
      if (ai) {
        return ai;
      }
    }

    if (rules.professionId || rules.industryId) {
      return toRulesResult(rules);
    }

    return null;
  }

  async correct(
    jobId: string,
    input: { professionId?: string | null; industryId?: string | null },
    correctedBy: string,
  ): Promise<ClassificationResult> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { professionId: true, industryId: true },
    });

    if (!job) {
      throw new Error('JOB_NOT_FOUND');
    }

    if (input.professionId) {
      const exists = await this.prisma.profession.findUnique({ where: { id: input.professionId } });
      if (!exists) {
        throw new Error('PROFESSION_NOT_FOUND');
      }
    }
    if (input.industryId) {
      const exists = await this.prisma.industry.findUnique({ where: { id: input.industryId } });
      if (!exists) {
        throw new Error('INDUSTRY_NOT_FOUND');
      }
    }

    const professionId = input.professionId === undefined ? job.professionId : input.professionId;
    const industryId = input.industryId === undefined ? job.industryId : input.industryId;

    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({
        where: { id: jobId },
        data: {
          professionId,
          industryId,
          professionConfidence: 1,
          industryConfidence: 1,
          classificationSource: 'manual',
        },
      });

      const corrections = [
        input.professionId !== undefined && input.professionId !== job.professionId
          ? { field: 'profession', oldValue: job.professionId, newValue: input.professionId }
          : null,
        input.industryId !== undefined && input.industryId !== job.industryId
          ? { field: 'industry', oldValue: job.industryId, newValue: input.industryId }
          : null,
      ].filter(Boolean) as Array<{ field: string; oldValue: string | null; newValue: string | null }>;

      for (const correction of corrections) {
        await tx.classificationCorrection.create({
          data: {
            jobId,
            field: correction.field,
            oldValue: correction.oldValue,
            newValue: correction.newValue ?? '',
            correctedBy,
          },
        });
      }
    });

    return {
      professionId,
      industryId,
      professionConfidence: 1,
      industryConfidence: 1,
      source: 'manual',
    };
  }

  private async classifyWithAi(input: RuleInput): Promise<ClassificationResult | null> {
    const provider = this.provider;
    if (!provider) {
      return null;
    }

    const prompt = [
      'Классифицируй вакансию по двум осям. Верни строго JSON:',
      '{"profession":"id","industry":"id","confidence":0.0}',
      `profession — один из: ${Object.entries(PROFESSION_NAMES_RU).map(([id, name]) => `${id} (${name})`).join(', ')}`,
      `industry — один из: ${Object.entries(INDUSTRY_NAMES_RU).map(([id, name]) => `${id} (${name})`).join(', ')}`,
      'Если не уверен — confidence меньше 0.6.',
      `Вакансия: ${input.title}`,
      input.companyName ? `Компания: ${input.companyName}` : '',
      input.description ? `Описание: ${input.description.slice(0, 1500)}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await provider.complete({
        tool: 'resume_parse',
        messages: [
          { role: 'system', content: 'Ты классификатор вакансий. Отвечай только JSON.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0,
      });

      const parsed = parseAiJson(response.content);
      if (!parsed) {
        return null;
      }

      const confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0;
      if (confidence < 0.6) {
        return null;
      }

      const professionId =
        typeof parsed.profession === 'string' && parsed.profession in PROFESSION_NAMES_RU
          ? parsed.profession
          : null;
      const industryId =
        typeof parsed.industry === 'string' && parsed.industry in INDUSTRY_NAMES_RU
          ? parsed.industry
          : null;

      if (!professionId && !industryId) {
        return null;
      }

      return {
        professionId,
        industryId,
        professionConfidence: confidence,
        industryConfidence: confidence,
        source: 'ai',
      };
    } catch {
      return null;
    }
  }
}

function toRulesResult(rules: ReturnType<typeof classifyByRules>): ClassificationResult {
  return {
    professionId: rules.professionId,
    industryId: rules.industryId,
    professionConfidence: rules.professionConfidence,
    industryConfidence: rules.industryConfidence,
    source: 'rules',
  };
}

function parseAiJson(content: string): { profession?: unknown; industry?: unknown; confidence?: unknown } | null {
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as { profession?: unknown; industry?: unknown; confidence?: unknown };
  } catch {
    return null;
  }
}
