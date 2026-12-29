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
    { id: 'a', title: 'Alpha', content: '<p>text</p>', lastModified: 1 },
  ]));
  render(<App />);
  fireEvent.click(screen.getByText('Alpha'));
});
afterEach(() => vi.useRealTimers());

const rename = (title: string) =>
  fireEvent.change(screen.getByLabelText('Document title'), { target: { value: title } });
const wait = () => act(() => { vi.advanceTimersByTime(3000); });

it('saves a new title without a text change', () => {
  rename('Plan');
  wait();
  expect(saved()).toMatchObject([{ title: 'Plan', content: '<p>text</p>' }]);
});

it('saves both when the title changes right after the text', () => {
  type('<p>more</p>');
  rename('Plan');
  wait();
  expect(saved()).toMatchObject([{ title: 'Plan', content: '<p>more</p>' }]);
});
