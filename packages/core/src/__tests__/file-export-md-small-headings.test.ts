/**
 * HTML and Markdown both have six heading levels.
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

describe('exportToMarkdown: h5 and h6', () => {
  it('writes them as headings, apart from the text below', () => {
    expect(md('<h5>Notes</h5><p>Text</p>')).toBe('##### Notes\n\nText');
    expect(md('<h6>Notes</h6><p>Text</p>')).toBe('###### Notes\n\nText');
  });
});
