import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../../../apps/esheets/src/App';

vi.mock('../../../apps/shared/LoginScreen', () => ({
  LoginScreen: ({ children }: { children: ReactNode }) => children,
}));

const cell = (row: number, col: number) =>
  document.querySelectorAll('tbody tr')[row].querySelectorAll('td.grid-cell')[col] as HTMLElement;

it('enters each typed character once when typing starts on a selected cell', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(cell(0, 0));
  await user.keyboard('12{Enter}');
  expect(cell(0, 0).textContent).toBe('12');
});
