/**
 * "**word **next" is not bold in Markdown: the marks must touch the text.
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

describe('exportToMarkdown: spaces at the edge of bold and italic text', () => {
  it('moves them outside the marks', () => {
    expect(md('<p><b>Note </b>this</p>')).toBe('**Note** this');
    expect(md('<p>see<i> this</i></p>')).toBe('see *this*');
  });

  it('handles bold and italic together', () => {
    expect(md('<p><b><i>Note </i></b>this</p>')).toBe('***Note*** this');
  });

  it('leaves spaces inside the text alone', () => {
    expect(md('<p><b>two words</b> here</p>')).toBe('**two words** here');
  });
});
