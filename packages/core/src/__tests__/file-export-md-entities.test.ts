/**
 * exportToMarkdown gets innerHTML, where text is HTML-escaped. Each character
 * reference must be decoded exactly once.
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

describe('exportToMarkdown: character references', () => {
  it('writes &nbsp; as a non-breaking space', () => {
    expect(md('<p>Tom&nbsp; Jerry</p>')).toBe('Tom\u00a0 Jerry');
  });

  it('decodes numeric references', () => {
    expect(md('<p>it&#39;s &#x20AC;5</p>')).toBe("it's €5");
  });

  it('keeps text the user typed as "&lt;"', () => {
    expect(md('<p>Type &amp;lt; for &lt;</p>')).toBe('Type &lt; for <');
  });

  it('decodes a reference that follows a bare ampersand', () => {
    expect(md('<p>a &b&lt;c</p>')).toBe('a &b<c');
  });
});
