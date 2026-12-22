import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import NoteEditor from '../../../apps/enotes/src/components/NoteEditor';

function preview(content: string) {
  const note = { id: 'a', title: '', content, tags: [], pinned: false, createdAt: 1, updatedAt: 1 };
  render(<NoteEditor note={note} onUpdate={vi.fn()} />);
  fireEvent.click(screen.getByTitle('Toggle Markdown Preview'));
  return document.querySelector('.note-content-rendered')!;
}

it('shows a code block as it was written', () => {
  const source = '# install\n- a * b * c\n[x] <b>done</b>';
  const out = preview(`# Title\n\`\`\`sh\n${source}\n\`\`\`\n**bold**`);
  expect(out.querySelector('pre code')!.innerHTML).toBe(source.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  expect(out.querySelector('pre')).toHaveAttribute('data-lang', 'sh');
  expect(out.querySelector('h1')).toHaveTextContent('Title');
  expect(out.querySelector('strong')).toHaveTextContent('bold');
});

it('shows inline code as it was written', () => {
  expect(preview('use `a*b*c` here').querySelector('code')!.innerHTML).toBe('a*b*c');
});
