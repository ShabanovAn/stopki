import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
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
  constructor(private readonly prisma: PrismaService) {}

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
    if (!rules.professionId && !rules.industryId) {
      return null;
    }

    return {
      professionId: rules.professionId,
      industryId: rules.industryId,
      professionConfidence: rules.professionConfidence,
      industryConfidence: rules.industryConfidence,
      source: 'rules',
    };
  }
}
