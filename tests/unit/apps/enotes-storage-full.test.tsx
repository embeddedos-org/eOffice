import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../../../apps/enotes/src/App';

vi.mock('../../../apps/shared/LoginScreen', () => ({
  LoginScreen: ({ children }: { children: ReactNode }) => children,
}));
afterEach(() => vi.restoreAllMocks());

it('keeps the note open and warns when browser storage is full', () => {
  render(<App />);
  expect(screen.queryByRole('alert')).toBeNull();

  const setItem = window.localStorage.setItem;
  vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, value) => {
    if (key === 'enotes-data') throw new DOMException('full', 'QuotaExceededError');
    setItem(key, value);
  });
  fireEvent.click(screen.getAllByText(/New Note/)[0]);

  expect(screen.getByPlaceholderText(/Start writing/)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('not saved');
});
