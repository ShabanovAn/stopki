import type { HTMLAttributes, ReactNode } from 'react';

export function Card({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      {...rest}
      className={`rounded-[20px] border border-emerald/15 bg-surface-2 ${className}`}
    >
      {children}
    </div>
  );
}
