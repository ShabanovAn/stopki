export interface DigestJob {
  id: string;
  title: string;
  companyName: string;
  skills: string[];
  locationCity: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
}

export interface DigestCandidate extends DigestJob {
  score: number;
}

/** Детерминированный матчинг: совпадения навыков и слов должности в тексте резюме. */
export function scoreResumeMatch(resumeText: string, job: DigestJob): number {
  const haystack = resumeText.toLowerCase();
  if (!haystack.trim()) {
    return 0;
  }

  const skillHits = job.skills.filter(
    (skill) => skill.trim().length > 1 && haystack.includes(skill.trim().toLowerCase()),
  ).length;

  const titleWords = job.title
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter((word) => word.length >= 3);
  const titleHits = titleWords.filter((word) => haystack.includes(word)).length;

  return skillHits * 2 + titleHits;
}

export function pickDigestJobs(
  resumeText: string,
  jobs: DigestJob[],
  limit = 5,
): DigestCandidate[] {
  return jobs
    .map((job) => ({ ...job, score: scoreResumeMatch(resumeText, job) }))
    .filter((job) => job.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
