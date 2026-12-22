import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../../../apps/esheets/src/App';

vi.mock('../../../apps/shared/LoginScreen', () => ({
  LoginScreen: ({ children }: { children: ReactNode }) => children,
}));

const cell = (row: number, col: number) =>
  document.querySelectorAll('tbody tr')[row].querySelectorAll('td.grid-cell')[col] as HTMLElement;
const editor = () => document.querySelector('.grid-cell-input') as HTMLInputElement;

async function typeInA1() {
  const user = userEvent.setup();
  render(<App />);
  await user.dblClick(cell(0, 0));
  fireEvent.change(editor(), { target: { value: 'hello' } });
  return user;
}

describe('eSheets cell editor and the mouse', () => {
  it('keeps the typed value when another cell is clicked', async () => {
    const user = await typeInA1();
    await user.click(cell(1, 1));
    expect(cell(0, 0).textContent).toBe('hello');
    expect(screen.getByDisplayValue('B2')).toBeInTheDocument();
  });

  it('stays open when the click is inside the editor', async () => {
    const user = await typeInA1();
    await user.click(editor());
    expect(editor()).toHaveValue('hello');
    await user.dblClick(editor());
    expect(editor()).toHaveValue('hello');
  });
});
