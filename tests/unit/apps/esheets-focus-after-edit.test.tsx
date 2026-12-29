import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../../../apps/esheets/src/App';

vi.mock('../../../apps/shared/LoginScreen', () => ({
  LoginScreen: ({ children }: { children: ReactNode }) => children,
}));

const cell = (row: number, col: number) =>
  document.querySelectorAll('tbody tr')[row].querySelectorAll('td.grid-cell')[col] as HTMLElement;

it.each([
  ['Enter', 'new', 1, 0],
  ['Tab', 'new', 0, 1],
  ['Escape', '', 0, 0],
])('keeps the keyboard on the grid after %s', async (key, value, row, col) => {
  const user = userEvent.setup();
  render(<App />);
  await user.dblClick(cell(0, 0));
  fireEvent.change(document.querySelector('.grid-cell-input')!, { target: { value: 'new' } });
  await user.keyboard(`{${key}}`);
  expect(cell(0, 0).textContent).toBe(value);

  await user.keyboard('{F2}');
  expect(cell(row, col).querySelector('.grid-cell-input')).toBeInTheDocument();
});
