import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.setItem('edocs-documents', JSON.stringify([
    { id: 'a', title: 'Alpha', content: '<p>alpha</p>', lastModified: 2 },
    { id: 'b', title: 'Beta', content: '<p>beta</p>', lastModified: 1 },
  ]));
});
afterEach(() => vi.useRealTimers());

it('does not save the next document over the one that was edited', () => {
  render(<App />);
  fireEvent.click(screen.getByText('Alpha'));
  type('<p>alpha edited</p>');
  fireEvent.click(screen.getByText('Beta'));
  expect(editor().innerHTML).toBe('<p>beta</p>');

  act(() => { vi.advanceTimersByTime(3000); });
  expect(saved().find((d) => d.id === 'a')?.content).toBe('<p>alpha edited</p>');
  expect(saved().find((d) => d.id === 'b')?.content).toBe('<p>beta</p>');
});
