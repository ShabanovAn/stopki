import type { InputHTMLAttributes, ReactNode } from 'react';

interface FieldProps {
  label?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}

export function Field({ label, hint, error, children, htmlFor }: FieldProps) {
  return (
    <label className="block" htmlFor={htmlFor}>
      {label && <span className="text-[12px] text-ink-muted">{label}</span>}
      <div className={label ? 'mt-1.5' : ''}>{children}</div>
      {error ? (
        <span role="alert" className="mt-1 block text-[11px] text-danger">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] text-ink-muted/80">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput({
  className = '',
  invalid = false,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={[
        'w-full rounded-xl border bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60',
        'focus:outline-none',
        invalid ? 'border-danger/60 focus:border-danger' : 'border-white/10 focus:border-emerald/50',
        className,
      ].join(' ')}
    />
  );
}
