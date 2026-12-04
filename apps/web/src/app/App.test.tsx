import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('показывает бренд и таб-бар', () => {
    render(<App />);

    expect(screen.getByText('Стопки')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Стопка/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Избранное/ })).toBeInTheDocument();
  });

  it('открывает экран стопки с демо-состоянием', () => {
    render(<App />);

    expect(screen.getByText('Персональная подборка')).toBeInTheDocument();
    expect(screen.getByText('Каркас интерфейса')).toBeInTheDocument();
  });
});
