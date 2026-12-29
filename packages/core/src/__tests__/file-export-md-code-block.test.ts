/**
 * <pre><code> is one code block. Its text must not get inline code marks too.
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

describe('exportToMarkdown: code blocks', () => {
  it('does not add backticks inside the fence', () => {
    expect(md('<pre><code>x = 1</code></pre>')).toBe('```\nx = 1\n```');
  });

  it('accepts a language class on the code tag', () => {
    expect(md('<pre><code class="language-js">x = 1</code></pre>')).toBe('```\nx = 1\n```');
  });

  it('still marks inline code', () => {
    expect(md('<p>Run <code>ls</code></p>')).toBe('Run `ls`');
  });
});
