import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import NoteEditor from '../../../apps/enotes/src/components/NoteEditor';

function preview(content: string) {
  const note = { id: 'a', title: '', content, tags: [], pinned: false, createdAt: 1, updatedAt: 1 };
  render(<NoteEditor note={note} onUpdate={vi.fn()} />);
  fireEvent.click(screen.getByTitle('Toggle Markdown Preview'));
  return document.querySelector('.note-content-rendered')!;
}

it('shows an image added with the Image button', () => {
  const img = preview('![my photo.png](data:image/png;base64,iVBORw0KGgo=)').querySelector('img');
  expect(img).toHaveAttribute('src', 'data:image/png;base64,iVBORw0KGgo');
  expect(img).toHaveAttribute('alt', 'my photo.png');
});

it('keeps image data that looks like an event handler', () => {
  const img = preview('![x](data:image/png;base64,iVBORonAb12=)').querySelector('img');
  expect(img).toHaveAttribute('src', 'data:image/png;base64,iVBORonAb12');
});

it('does not turn other addresses into images, and still shows links', () => {
  const out = preview('![x](javascript:alert) ![y](data:text/html;base64,AAAA) [eOS](https://example.com)');
  expect(out.querySelector('img')).toBeNull();
  expect(out.querySelector('a')).toHaveAttribute('href', 'https://example.com');
});
