import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import NoteEditor from '../../../apps/enotes/src/components/NoteEditor';
import type { Note } from '../../../apps/enotes/src/App';

const note = (id: string): Note => ({
  id, title: '', content: '', tags: [], pinned: false, createdAt: 1, updatedAt: 1,
});
const typeTitle = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText(/Note title/), { target: { value } });
const typeContent = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText(/Start writing/), { target: { value } });

// The updates each note received, merged.
let saved: Record<string, Partial<Note>>;
const onUpdate = (id: string, updates: Partial<Note>) => { saved[id] = { ...saved[id], ...updates }; };

beforeEach(() => { vi.useFakeTimers(); saved = {}; });
afterEach(() => vi.useRealTimers());

it('saves the title when the text is typed right after it', () => {
  render(<NoteEditor note={note('a')} onUpdate={onUpdate} />);
  typeTitle('Shopping');
  typeContent('milk');
  act(() => { vi.advanceTimersByTime(500); });
  expect(saved.a).toEqual({ title: 'Shopping', content: 'milk' });
});

it('saves the last edit when another note is opened and edited at once', () => {
  const { rerender } = render(<NoteEditor note={note('a')} onUpdate={onUpdate} />);
  typeContent('text of a');
  rerender(<NoteEditor note={note('b')} onUpdate={onUpdate} />);
  typeContent('text of b');
  act(() => { vi.advanceTimersByTime(500); });
  expect(saved).toEqual({ a: { content: 'text of a' }, b: { content: 'text of b' } });
});
