import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('вызывает onClick и рендерит текст', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Сохранить</Button>);

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('в состоянии loading блокируется и сообщает об этом', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Отправляем…
      </Button>,
    );

    const button = screen.getByRole('button', { name: /Отправляем/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('поддерживает варианты и размеры без потери доступности', () => {
    render(
      <Button variant="destructive" size="s">
        Удалить
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Удалить' });
    expect(button.className).toContain('text-danger');
    expect(button.className).toContain('text-[12px]');
  });

  it('не растягивается без fullWidth', () => {
    render(<Button>Обычная</Button>);
    expect(screen.getByRole('button', { name: 'Обычная' }).className).not.toContain('w-full');
  });

  it('растягивается с fullWidth', () => {
    render(<Button fullWidth>Широкая</Button>);
    expect(screen.getByRole('button', { name: 'Широкая' }).className).toContain('w-full');
  });
});
