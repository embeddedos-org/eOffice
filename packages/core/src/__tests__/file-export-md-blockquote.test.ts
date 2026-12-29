/**
 * Every line of a quote needs the ">" marker.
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

describe('exportToMarkdown: quotes', () => {
  it('marks every paragraph of a quote', () => {
    expect(md('<blockquote><p>one</p><p>two</p></blockquote><p>after</p>'))
      .toBe('> one\n> \n> two\n\nafter');
  });

  it('marks the line after a line break', () => {
    expect(md('<blockquote>one<br>two</blockquote>')).toBe('> one\n> two');
  });
});
