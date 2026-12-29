import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import Editor from '../../../apps/edocs/src/components/Editor';

function replaceAll(html: string, find: string, replace: string) {
  const ref = createRef<HTMLDivElement>();
  render(<Editor ref={ref} content="" onChange={vi.fn()} onCursorChange={vi.fn()} showFindReplace />);
  ref.current!.innerHTML = html;
  fireEvent.change(screen.getByPlaceholderText('Find...'), { target: { value: find } });
  fireEvent.change(screen.getByPlaceholderText('Replace...'), { target: { value: replace } });
  fireEvent.click(screen.getByTitle('Replace All'));
  return ref.current!.innerHTML;
}

it.each([
  ['a tag name', '<p>a <strong>strong</strong> tea</p>', 'strong', 'weak', '<p>a <strong>weak</strong> tea</p>'],
  ['an attribute', '<p style="color: red;">red</p>', 'red', 'blue', '<p style="color: red;">blue</p>'],
  ['an entity', '<p>R&amp;D amp</p>', 'amp', 'x', '<p>R&amp;D x</p>'],
  ['$ in the replacement', '<p>cost</p>', 'cost', "$&$'", "<p>$&amp;$'</p>"],
  ['markup in the replacement', '<p>hi</p>', 'hi', '<img src=x>', '<p>&lt;img src=x&gt;</p>'],
])('changes only the text: %s', (_name, html, find, replace, expected) => {
  expect(replaceAll(html, find, replace)).toBe(expected);
});
