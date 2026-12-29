/**
 * Numbered lists must keep their numbers and nested lists their level.
 */
import { describe, it, expect, vi } from 'vitest';

let written = '';
vi.stubGlobal('Blob', class {
  constructor(parts: string[]) { written = parts.join(''); }
});
vi.stubGlobal('document', {
  createElement: () => ({ click() {} }),
  body: { appendChild() {}, removeChild() {} },
});

import { exportToMarkdown } from '../file-export';

/** The Markdown for `html`, without the "# Doc" title. */
function md(html: string): string {
  exportToMarkdown('Doc', html);
  return written.replace('# Doc\n\n', '');
}

describe('exportToMarkdown: lists', () => {
  it('numbers the items of an ordered list', () => {
    expect(md('<ol><li>one</li><li>two</li></ol>')).toBe('1. one\n2. two');
  });

  it('starts each ordered list at 1', () => {
    expect(md('<ol><li>a</li></ol><p>x</p><ol><li>b</li></ol>')).toBe('1. a\n\nx\n\n1. b');
  });

  it('indents a nested list and keeps every marker', () => {
    expect(md('<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>'))
      .toBe('- a\n  - b\n  - c\n- d');
  });

  it('nests bullets in a numbered list', () => {
    expect(md('<ol><li>a<ul><li>b</li></ul></li><li>c</li></ol>')).toBe('1. a\n   - b\n2. c');
  });

  it('writes a plain bullet list as before', () => {
    expect(md('<p>Buy</p><ul><li><b>milk</b></li><li>eggs</li></ul>')).toBe('Buy\n\n- **milk**\n- eggs');
  });
});
