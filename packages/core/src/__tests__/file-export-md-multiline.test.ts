/**
 * HTML blocks may contain line breaks. exportToMarkdown must still convert them.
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

describe('exportToMarkdown: blocks that span several lines', () => {
  it('keeps paragraphs apart', () => {
    expect(md('<p>one\ntwo</p><p>three</p>')).toBe('one\ntwo\n\nthree');
  });

  it('keeps bold, links and list markers', () => {
    expect(md('<p><b>one\ntwo</b></p>')).toBe('**one\ntwo**');
    expect(md('<a href="https://example.com">one\ntwo</a>')).toBe('[one\ntwo](https://example.com)');
    expect(md('<ul><li>one\ntwo</li></ul>')).toBe('- one\ntwo');
  });

  it('fences a code block with more than one line', () => {
    expect(md('<pre>a = 1\nb = 2</pre>')).toBe('```\na = 1\nb = 2\n```');
  });

  it('writes a heading on one line', () => {
    expect(md('<h2>Long\n  title</h2><p>Text</p>')).toBe('## Long title\n\nText');
  });
});
