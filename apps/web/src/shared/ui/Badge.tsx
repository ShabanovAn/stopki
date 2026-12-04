import type { ReactNode } from 'react';

type Tone = 'neutral' | 'emerald' | 'gold' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'border-white/10 text-ink-muted',
  emerald: 'border-emerald/40 bg-emerald/10 text-emerald-light',
  gold: 'border-gold/30 bg-gold/5 text-gold',
  danger: 'border-danger/30 bg-danger/10 text-danger',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
