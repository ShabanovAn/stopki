import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { palette } from '@stopki/shared';
import { Sheet } from './Sheet';

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  const red = Number.parseInt(clean.slice(0, 2), 16);
  const green = Number.parseInt(clean.slice(2, 4), 16);
  const blue = Number.parseInt(clean.slice(4, 6), 16);
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

export function contrastRatio(foreground: string, background: string): number {
  const light = Math.max(luminance(foreground), luminance(background));
  const dark = Math.min(luminance(foreground), luminance(background));
  return (light + 0.05) / (dark + 0.05);
}

describe('контраст Emerald Noir', () => {
  it('основной текст читается на всех поверхностях (AA)', () => {
    expect(contrastRatio(palette.textPrimary, palette.background)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(palette.textPrimary, palette.surface1)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(palette.textPrimary, palette.surface2)).toBeGreaterThanOrEqual(7);
  });

  it('вторичный текст проходит AA на поверхностях', () => {
    expect(contrastRatio(palette.textSecondary, palette.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.textSecondary, palette.surface1)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.textSecondary, palette.surface2)).toBeGreaterThanOrEqual(4.5);
  });

  it('акцентные цвета читаются на тёмном фоне', () => {
    expect(contrastRatio(palette.emerald, palette.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.gold, palette.surface1)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.danger, palette.background)).toBeGreaterThanOrEqual(4.5);
  });

  it('тёмный текст на изумрудной кнопке читается', () => {
    expect(contrastRatio(palette.background, palette.emerald)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Sheet', () => {
  it('закрывается по Escape', () => {
    let closed = false;
    render(
      <Sheet open onClose={() => (closed = true)} title="Фильтры">
        <p>Содержимое</p>
      </Sheet>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closed).toBe(true);
  });
});
