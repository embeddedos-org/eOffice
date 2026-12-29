/**
 * Links and images must be exported whatever the order of their attributes.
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

describe('exportToMarkdown: attribute order', () => {
  it('keeps a link whose first attribute is not href', () => {
    expect(md('<a target="_blank" rel="noopener" href="https://example.com">Site</a>'))
      .toBe('[Site](https://example.com)');
  });

  it('keeps an image whose alt or class comes before src', () => {
    expect(md('<img alt="Logo" src="logo.png">')).toBe('![Logo](logo.png)');
    expect(md('<img class="wide" src="logo.png">')).toBe('![](logo.png)');
  });

  it('does not take data-src or data-href for the address', () => {
    expect(md('<img data-src="lazy.png" src="logo.png">')).toBe('![](logo.png)');
    expect(md('<a data-href="x" href="https://example.com">Site</a>')).toBe('[Site](https://example.com)');
  });
});
