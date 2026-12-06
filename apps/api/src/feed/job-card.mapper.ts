import type { JobCard } from '@stopki/shared';
import type { Job, JobSource, Source } from '@prisma/client';
import { computeMatchScore, type MatchProfile } from './match-score';

export type JobWithSources = Job & {
  sources: Array<JobSource & { source: Pick<Source, 'name'> }>;
};

export interface ProfileLike {
  desiredTitles: string[];
  skills: string[];
  city: string | null;
  workModes: MatchProfile['workModes'];
  salaryMin: number | null;
  salaryCurrency: string;
}

export function toMatchProfile(profile: ProfileLike): MatchProfile {
  return {
    desiredTitles: profile.desiredTitles,
    skills: profile.skills,
    city: profile.city,
    workModes: profile.workModes,
    salaryMin: profile.salaryMin,
    salaryCurrency: profile.salaryCurrency,
  };
}

export function toJobCard(job: JobWithSources, profile: MatchProfile | null): JobCard {
  const primary = job.sources.find((source) => source.isPrimary) ?? job.sources[0];
  const match = profile
    ? computeMatchScore(
        {
          title: job.title,
          skills: job.skills,
          city: job.locationCity,
          workMode: job.workMode,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          salaryCurrency: job.salaryCurrency,
          isSalaryNegotiable: job.isSalaryNegotiable,
        },
        profile,
      )
    : { score: 0, reasons: [] as string[] };

  return {
    id: job.id,
    title: job.title,
    company: job.companyName,
    description: job.description,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    isSalaryNegotiable: job.isSalaryNegotiable,
    city: job.locationCity,
    workMode: job.workMode,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    skills: job.skills,
    publishedAt: job.publishedAt?.toISOString() ?? null,
    sourceName: primary?.source.name ?? null,
    matchScore: match.score,
    matchReasons: match.reasons,
    verified: job.verified,
    isDemo: job.dataOrigin === 'demo',
  };
}


