import { useEffect, useMemo, useState } from 'react';
import type { AiDraft, FavoriteItem } from '@stopki/shared';
import { useFavorites } from '../../features/favorites/useFavorites';
import {
  useAddVersion,
  useAiTool,
  useAiUsage,
  useCreateResume,
  useResumeDetail,
  useResumes,
  useUploadResumeFile,
} from '../../features/ai/useAi';
import { ApiError } from '../../shared/lib/api-client';
import { Badge, Button, EmptyState, ErrorState, Field, SkeletonCard, TextInput } from '../../shared/ui';

const TOOL_LABEL: Record<string, string> = {
  resume_parse: 'Разбор резюме',
  resume_adapt: 'Адаптация резюме',
  cover_letter: 'Сопроводительное письмо',
};

function versionsLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return `${count} версия`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} версии`;
  }
  return `${count} версий`;
}

export function AiPage() {
  const usage = useAiUsage();
  const resumes = useResumes();
  const createResume = useCreateResume();
  const runTool = useAiTool();
  const favorites = useFavorites(10);

  const resume = resumes.data?.items[0] ?? null;
  const detail = useResumeDetail(resume?.id ?? null);
  const addVersion = useAddVersion(resume?.id ?? '');
  const uploadFile = useUploadResumeFile(resume?.id ?? '');

  const [title, setTitle] = useState('Основное резюме');
  const [draftText, setDraftText] = useState('');
  const [jobId, setJobId] = useState('');
  const [aiDraft, setAiDraft] = useState<AiDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (detail.data?.versions?.[0] && !draftText) {
      setDraftText(detail.data.versions[0].text);
    }
  }, [detail.data, draftText]);

  const jobs = useMemo(() => favorites.data?.pages.flatMap((page: { items: FavoriteItem[] }) => page.items) ?? [], [favorites.data]);
  const selectedJob = jobs.find((job) => job.id === jobId) ?? null;

  const errorText = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.code === 'AI_LIMIT_REACHED') {
        return error.message;
      }
      if (error.code === 'AI_DISABLED') {
        return 'AI-помощник не настроен на сервере';
      }
      return error.message;
    }
    return 'Что-то пошло не так, попробуйте ещё раз';
  };

  const submitResume = (): void => {
    setMessage(null);
    createResume.mutate(
      { title: title.trim(), text: draftText.trim() },
      { onError: (error: unknown) => setMessage(errorText(error)) },
    );
  };

  const saveVersion = (): void => {
    setMessage(null);
    addVersion.mutate(
      { text: draftText.trim(), origin: 'user' },
      {
        onSuccess: () => setMessage('Сохранена новая версия резюме'),
        onError: (error: unknown) => setMessage(errorText(error)),
      },
    );
  };

  const uploadResume = (file: File): void => {
    setMessage(null);
    uploadFile.mutate(file, {
      onSuccess: (data) => {
        setDraftText(data.version.text);
        setMessage(`Файл «${data.file.fileName}» загружен, текст извлечён`);
      },
      onError: (error: unknown) => setMessage(errorText(error)),
    });
  };

  const runParse = (): void => {
    setMessage(null);
    setAiDraft(null);
    runTool.mutate(
      { tool: 'parse', text: draftText.trim() },
      {
        onSuccess: setAiDraft,
        onError: (error: unknown) => setMessage(errorText(error)),
      },
    );
  };

  const runAdapt = (): void => {
    if (!selectedJob) {
      return;
    }
    setMessage(null);
    setAiDraft(null);
    runTool.mutate(
      { tool: 'adapt', text: draftText.trim(), jobId: selectedJob.id },
      { onSuccess: setAiDraft, onError: (error: unknown) => setMessage(errorText(error)) },
    );
  };

  const runCover = (): void => {
    if (!selectedJob) {
      return;
    }
    setMessage(null);
    setAiDraft(null);
    runTool.mutate(
      { tool: 'cover', jobId: selectedJob.id },
      { onSuccess: setAiDraft, onError: (error: unknown) => setMessage(errorText(error)) },
    );
  };

  const acceptDraft = (): void => {
    if (!aiDraft || !resume) {
      return;
    }
    setMessage(null);
    addVersion.mutate(
      { text: aiDraft.text, origin: 'ai', aiRunId: aiDraft.runId },
      {
        onSuccess: () => {
          setMessage('Черновик сохранён новой версией — оригинал не изменён');
          setAiDraft(null);
        },
        onError: (error: unknown) => setMessage(errorText(error)),
      },
    );
  };

  if (resumes.isPending) {
    return <SkeletonCard />;
  }

  if (resumes.isError) {
    return <ErrorState onRetry={() => void resumes.refetch()} />;
  }

  return (
    <section className="flex flex-1 flex-col pt-1 pb-8">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
          AI-помощник
        </div>
        {usage.data && (
          <Badge tone={usage.data.used >= usage.data.limit ? 'danger' : 'neutral'}>
            {usage.data.used}/{usage.data.limit} запросов
          </Badge>
        )}
      </div>

      {!resume && (
        <div className="mt-4 rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
          <h1 className="text-[18px] font-semibold">Добавьте резюме</h1>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Вставьте текст — на его основе AI подготовит черновики. Оригинал не перезаписывается.
          </p>
          <div className="mt-3 space-y-3">
            <Field label="Название">
              <TextInput value={title} onChange={(event) => setTitle(event.target.value)} />
            </Field>
            <Field label="Текст резюме" hint="Минимум 50 символов">
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                rows={8}
                maxLength={20_000}
                placeholder="Опыт, навыки, образование"
                className="w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
              />
            </Field>
            {message && <p className="text-[12px] text-danger">{message}</p>}
            <Button
              fullWidth
              disabled={draftText.trim().length < 50 || title.trim().length < 2}
              loading={createResume.isPending}
              onClick={submitResume}
            >
              Сохранить резюме
            </Button>
          </div>
        </div>
      )}

      {resume && (
        <div className="mt-4 space-y-4">
          <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-[17px] font-semibold">{resume.title}</h1>
              <Badge tone="neutral">{versionsLabel(resume.versionsCount)}</Badge>
            </div>

            <textarea
              value={draftText}
              onChange={(event) => setDraftText(event.target.value)}
              rows={8}
              maxLength={20_000}
              className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-[13px] leading-relaxed text-ink focus:border-emerald/50 focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="m" onClick={saveVersion} loading={addVersion.isPending}>
                Новая версия
              </Button>
              <label
                className={`flex cursor-pointer items-center rounded-xl border border-white/10 px-4 py-2 text-[13px] font-medium text-ink-muted transition-colors hover:text-ink ${
                  uploadFile.isPending ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      uploadResume(file);
                    }
                    event.target.value = '';
                  }}
                />
                {uploadFile.isPending ? 'Загружаем…' : 'Загрузить файл'}
              </label>
              <Button variant="ghost" size="m" onClick={runParse} loading={runTool.isPending}>
                Разобрать
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-ink-muted/70">PDF, DOCX или TXT · до 5 МБ · до 3 файлов</p>
          </div>

          <div className="rounded-[20px] border border-white/10 bg-surface-1 p-4">
            <p className="text-[12px] text-ink-muted">Вакансия для инструментов</p>
            {jobs.length === 0 ? (
              <p className="mt-1 text-[12px] text-ink-muted/80">
                Сохраните вакансию в избранное — она появится здесь
              </p>
            ) : (
              <select
                value={jobId}
                onChange={(event) => setJobId(event.target.value)}
                aria-label="Вакансия"
                className="mt-2 w-full rounded-xl border border-white/10 bg-surface-2 px-3 py-3 text-[13px] text-ink focus:border-emerald/50 focus:outline-none"
              >
                <option value="">Выберите вакансию</option>
                {jobs.map((job: FavoriteItem) => (
                  <option key={job.id} value={job.id}>
                    {job.title} — {job.company}
                  </option>
                ))}
              </select>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="m" disabled={!selectedJob} loading={runTool.isPending} onClick={runCover}>
                Письмо
              </Button>
              <Button
                variant="secondary"
                size="m"
                disabled={!selectedJob}
                loading={runTool.isPending}
                onClick={runAdapt}
              >
                Адаптировать
              </Button>
            </div>
          </div>

          {message && (
            <p className="rounded-xl border border-emerald/25 bg-emerald/10 px-4 py-3 text-[12px] text-emerald-light">
              {message}
            </p>
          )}

          {aiDraft && (
            <div className="rounded-[20px] border border-emerald/25 bg-surface-2 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold">{TOOL_LABEL[aiDraft.tool]}</p>
                <Badge tone={aiDraft.provider === 'mock' ? 'gold' : 'neutral'}>
                  {aiDraft.provider}:{aiDraft.model}
                </Badge>
              </div>

              {aiDraft.parsed ? (
                <div className="mt-3 space-y-2">
                  <p className="text-[12px] text-ink-muted">{aiDraft.parsed.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {aiDraft.parsed.skills.map((skill) => (
                      <span key={skill} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-ink-muted">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink-muted">{aiDraft.text}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {aiDraft.tool === 'resume_adapt' && (
                  <Button size="m" onClick={acceptDraft} loading={addVersion.isPending}>
                    Принять как версию
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="m"
                  onClick={() => {
                    void navigator.clipboard?.writeText(aiDraft.text);
                    setMessage('Текст скопирован');
                  }}
                >
                  Копировать
                </Button>
                <Button variant="ghost" size="m" onClick={() => setAiDraft(null)}>
                  Закрыть
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {resume && jobs.length === 0 && (
        <div className="mt-4">
          <EmptyState
            icon="heart"
            title="Нет сохранённых вакансий"
            description="Для письма и адаптации нужна вакансия — сохраните её в стопке"
          />
        </div>
      )}
    </section>
  );
}




