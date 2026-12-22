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

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const wait = () => act(() => { vi.advanceTimersByTime(3000); });

it('saves text typed before a document was opened, once', () => {
  render(<App />);
  type('<p>first</p>');
  wait();
  type('<p>first draft</p>');
  wait();
  expect(saved().map((d) => d.content)).toEqual(['<p>first draft</p>']);
});

it('keeps that text when New Document is clicked', () => {
  render(<App />);
  type('<p>first</p>');
  fireEvent.click(screen.getByText('+ New Document'));
  expect(saved().map((d) => d.content)).toEqual(['<p>first</p>', '']);
});

it('does not create a document for an empty editor', () => {
  render(<App />);
  type('<br>');
  wait();
  expect(saved()).toEqual([]);
});
