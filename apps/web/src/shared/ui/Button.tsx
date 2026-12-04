import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';
type Size = 's' | 'm' | 'l';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-emerald text-bg hover:bg-emerald-light active:scale-[0.99]',
  secondary: 'border border-emerald/40 bg-emerald/10 text-emerald-light active:scale-[0.99]',
  ghost: 'border border-white/10 text-ink-muted hover:text-ink active:scale-[0.99]',
  destructive: 'border border-danger/40 bg-danger/10 text-danger active:scale-[0.99]',
};

const SIZES: Record<Size, string> = {
  s: 'px-3 py-1.5 text-[12px] rounded-lg',
  m: 'px-4 py-2.5 text-[13px] rounded-xl',
  l: 'px-5 py-3.5 text-sm rounded-xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'l',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled === true || loading;

  return (
    <button
      {...rest}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2 font-semibold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        VARIANTS[variant],
        SIZES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {loading ? (
        <>
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          {children}
        </>
      ) : (
        children
      )}
    </button>
  );
}
