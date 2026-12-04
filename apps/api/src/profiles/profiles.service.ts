import { Injectable, NotFoundException } from '@nestjs/common';
import type { OnboardingInput, OnboardingPreferences, OnboardingState } from '@stopki/shared';
import { PrismaService } from '../prisma/prisma.module';

interface ProfileRecord {
  desiredTitles: string[];
  skills: string[];
  city: string | null;
  countryCode: string | null;
  workModes: OnboardingPreferences['workModes'];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  experienceYears: unknown;
}

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async getState(userId: string): Promise<OnboardingState> {
    const [user, profile] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { onboardingCompletedAt: true },
      }),
      this.prisma.profile.findUnique({ where: { userId } }),
    ]);

    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Пользователь не найден' });
    }

    return {
      completed: user.onboardingCompletedAt !== null,
      preferences: profile ? toPreferences(profile) : null,
    };
  }

  async saveOnboarding(userId: string, input: OnboardingInput): Promise<OnboardingState> {
    const data = {
      desiredTitles: input.titles,
      skills: input.skills ?? [],
      city: input.city ?? null,
      countryCode: input.countryCode ?? null,
      workModes: input.workModes,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      salaryCurrency: input.salaryCurrency,
      experienceYears: input.experienceYears ?? null,
    };

    await this.prisma.$transaction([
      this.prisma.profile.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { onboardingCompletedAt: new Date() },
      }),
    ]);

    return this.getState(userId);
  }
}

function toPreferences(profile: ProfileRecord): OnboardingPreferences {
  return {
    titles: profile.desiredTitles,
    skills: profile.skills,
    city: profile.city,
    countryCode: profile.countryCode,
    workModes: profile.workModes,
    salaryMin: profile.salaryMin,
    salaryMax: profile.salaryMax,
    salaryCurrency: profile.salaryCurrency as OnboardingPreferences['salaryCurrency'],
    experienceYears: profile.experienceYears === null ? null : Number(profile.experienceYears),
  };
}
