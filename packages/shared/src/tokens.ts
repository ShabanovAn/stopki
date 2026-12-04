/** Дизайн-токены Emerald Noir. Единственный источник правды для web и будущей админки. */
export const palette = {
  background: '#050907',
  surface1: '#0B1510',
  surface2: '#10251B',
  emerald: '#00C982',
  emeraldLight: '#35E6A4',
  emeraldDark: '#087A50',
  textPrimary: '#F2F5F2',
  textSecondary: '#91A49A',
  gold: '#D6B66C',
  danger: '#FF5C5C',
  warning: '#E8B44A',
} as const;

export const radii = {
  card: 20,
  control: 12,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const motion = {
  swipeSnapMs: 260,
  sheetMs: 220,
  undoWindowMs: 4000,
} as const;

export type Palette = typeof palette;
