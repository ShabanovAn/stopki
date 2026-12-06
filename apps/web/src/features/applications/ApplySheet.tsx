import { useEffect, useState } from 'react';
import { Button, Sheet } from '../../shared/ui';
import { useResumeDetail, useResumes } from '../ai/useAi';
import { useApplyWithDocuments, useCoverLetters } from './useApply';

interface ApplySheetProps {
  jobId: string;
  open: boolean;
  onClose: () => void;
  onApplied: () => void;
}

export function ApplySheet({ jobId, open, onClose, onApplied }: ApplySheetProps) {
  const resumes = useResumes();
  const letters = useCoverLetters();
  const [resumeId, setResumeId] = useState('');
  const [coverLetterId, setCoverLetterId] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [letterText, setLetterText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const detail = useResumeDetail(resumeId || null);
  const apply = useApplyWithDocuments(jobId);

  useEffect(() => {
    if (!open || resumeId || !resumes.data?.items?.length) {
      return;
    }
    const primary = resumes.data.items.find((item) => item.isPrimary) ?? resumes.data.items[0];
    if (primary) {
      setResumeId(primary.id);
    }
  }, [open, resumeId, resumes.data]);

  useEffect(() => {
    if (!resumeId) {
      return;
    }
    const latest = detail.data?.versions[0];
    if (latest) {
      setResumeText(latest.text);
    }
  }, [resumeId, detail.data]);

  useEffect(() => {
    if (!coverLetterId) {
      return;
    }
    const letter = letters.data?.items.find((item) => item.id === coverLetterId);
    if (letter) {
      setLetterText(letter.text);
    }
  }, [coverLetterId, letters.data]);

  const submit = (): void => {
    setError(null);
    apply.mutate(
      {
        resumeId: resumeId || undefined,
        resumeText: resumeText.trim() || undefined,
        coverLetterId: coverLetterId || undefined,
        coverLetter: letterText.trim() || undefined,
      },
      {
        onSuccess: () => {
          onApplied();
          onClose();
        },
        onError: () => setError('Не удалось отправить отклик. Попробуйте ещё раз.'),
      },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Перед откликом"
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Отмена
          </Button>
          <Button onClick={submit} loading={apply.isPending} className="flex-[2]">
            Отправить отклик
          </Button>
        </div>
      }
    >
      <div className="space-y-5 pb-2">
        <section>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wide text-ink-muted">
            Резюме
          </h3>
          {resumes.isLoading ? (
            <p className="text-[13px] text-ink-muted">Загружаем резюме…</p>
          ) : resumes.data?.items?.length ? (
            <select
              value={resumeId}
              onChange={(event) => setResumeId(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-surface-1 px-3 py-2.5 text-[14px] text-ink"
            >
              {resumes.data.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                  {item.isPrimary ? ' · основное' : ''}
                </option>
              ))}
            </select>
          ) : (
            <p className="rounded-xl border border-white/10 px-3 py-2.5 text-[13px] text-ink-muted">
              Резюме пока нет. Создайте его в разделе AI.
            </p>
          )}
          <textarea
            value={resumeText}
            onChange={(event) => setResumeText(event.target.value)}
            rows={6}
            placeholder="Текст резюме, который увидит работодатель"
            className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-3 py-2.5 text-[13px] leading-relaxed text-ink"
          />
          <p className="mt-1 text-[11px] text-ink-muted/70">
            Правки сохранятся в этом отклике и не изменят основное резюме.
          </p>
        </section>

        <section>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wide text-ink-muted">
            Сопроводительное письмо
          </h3>
          {letters.data?.items?.length ? (
            <select
              value={coverLetterId}
              onChange={(event) => setCoverLetterId(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-surface-1 px-3 py-2.5 text-[14px] text-ink"
            >
              <option value="">Без сохранённого письма</option>
              {letters.data.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-[12px] text-ink-muted">Сохранённых писем пока нет.</p>
          )}
          <textarea
            value={letterText}
            onChange={(event) => setLetterText(event.target.value)}
            rows={5}
            placeholder="Напишите письмо или выберите сохранённое"
            className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-3 py-2.5 text-[13px] leading-relaxed text-ink"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[11px] text-ink-muted/70">AI-адаптация письма доступна в PRO.</p>
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-ink-muted/60"
            >
              AI в PRO
            </button>
          </div>
        </section>

        {error && <p className="text-[12px] text-red-300">{error}</p>}
      </div>
    </Sheet>
  );
}

