/**
 * In a contentEditable box, browsers put each new line in a <div>. Those lines
 * must stay separate.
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

describe('exportToMarkdown: lines typed in the editor', () => {
  it('keeps the lines apart', () => {
    expect(md('first<div>second</div><div>third</div>')).toBe('first\n\nsecond\n\nthird');
  });

  it('accepts an empty line', () => {
    expect(md('first<div><br></div><div>second</div>')).toBe('first\n\nsecond');
  });

  it('keeps a list item and a quote next to their marker', () => {
    expect(md('<ul><li><div>one</div></li></ul>')).toBe('- one');
    expect(md('<blockquote><div>quote</div></blockquote>')).toBe('> quote');
  });
});
