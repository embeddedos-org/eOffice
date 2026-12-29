import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import App from '../../../apps/edocs/src/App';

vi.mock('../../../apps/shared/LoginScreen', () => ({
  LoginScreen: ({ children }: { children: ReactNode }) => children,
}));

// jsdom has no innerText.
Object.defineProperty(HTMLElement.prototype, 'innerText', {
  configurable: true,
  get(this: HTMLElement) { return this.textContent ?? ''; },
});

const editor = () => screen.getByLabelText('Document editor');
function type(html: string) {
  editor().innerHTML = html;
  fireEvent.input(editor());
}
const saved = (): { id: string; title: string; content: string }[] =>
  JSON.parse(localStorage.getItem('edocs-documents') ?? '[]');

it('keeps unsaved text when the open document is clicked in the list', () => {
  localStorage.setItem('edocs-documents', JSON.stringify([
    { id: 'a', title: 'Alpha', content: '<p>old</p>', lastModified: 1 },
  ]));
  render(<App />);
  fireEvent.click(screen.getByText('Alpha'));
  expect(editor().innerHTML).toBe('<p>old</p>');
  type('<p>new</p>');
  fireEvent.click(screen.getByText('Alpha'));
  expect(editor().innerHTML).toBe('<p>new</p>');
  expect(saved()[0].id).toBe('a');
});
