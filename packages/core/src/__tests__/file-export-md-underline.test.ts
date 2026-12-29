/**
 * Markdown has no underline: "__text__" is bold. Underline stays an HTML tag.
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

describe('exportToMarkdown: underline', () => {
  it('keeps underlined text as <u>, not bold', () => {
    expect(md('<p>Read the <u>terms</u></p>')).toBe('Read the <u>terms</u>');
  });

  it('drops attributes of the tag and still strips other tags', () => {
    expect(md('<p><u class="x"><span>terms</span></u></p>')).toBe('<u>terms</u>');
  });
});
