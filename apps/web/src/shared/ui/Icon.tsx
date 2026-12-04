import type { ComponentProps, ReactNode } from 'react';

export type IconName =
  | 'stack'
  | 'search'
  | 'heart'
  | 'bookmark'
  | 'inbox'
  | 'user'
  | 'sparkles'
  | 'lock'
  | 'x'
  | 'check'
  | 'wifi-off'
  | 'chevron-right';

interface IconProps extends Omit<ComponentProps<'svg'>, 'children'> {
  name: IconName;
  size?: number;
  filled?: boolean;
}

const paths: Record<IconName, ReactNode> = {
  stack: (
    <>
      <path d="M12 3 3 7.5l9 4.5 9-4.5L12 3Z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </>
  ),
  heart: <path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20Z" />,
  bookmark: <path d="M6 4h12v16l-6-4-6 4V4Z" />,
  inbox: (
    <>
      <path d="M4 13h4l1.5 2.5h5L16 13h4" />
      <path d="M5 5h14l1 8v5H4v-5l1-8Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.7-3.4 3.5-5 7-5s6.3 1.6 7 5" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.7 9l5.5 1.7L13.7 12 12 17.5 10.3 12 4.8 10.7 10.3 9 12 3.5Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="10" rx="2.5" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" />
    </>
  ),
  x: <path d="M6 6 18 18M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  'wifi-off': (
    <>
      <path d="m3 3 18 18" />
      <path d="M5.5 10.5a11 11 0 0 1 13 0" />
      <path d="M9 14a5 5 0 0 1 6 0" />
      <path d="M12 18h.01" />
    </>
  ),
  'chevron-right': <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
};

export function Icon({ name, size = 22, filled = false, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
