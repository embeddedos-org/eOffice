/**
 * Tables inserted in eDocs must be exported as Markdown tables.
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

describe('exportToMarkdown: tables', () => {
  it('writes rows and cells', () => {
    const html = '<p>Before</p><table class="editor-table"><tbody>'
      + '<tr><td>Name</td><td>Age</td></tr><tr><td><b>Ann</b></td><td>30</td></tr>'
      + '</tbody></table><p>After</p>';
    expect(md(html)).toBe('Before\n\n| Name | Age |\n| --- | --- |\n| **Ann** | 30 |\n\nAfter');
  });

  it('keeps a cell on one line and escapes "|"', () => {
    expect(md('<table><tr><th>a|b</th></tr><tr><td>one<br>two</td></tr></table>'))
      .toBe('| a\\|b |\n| --- |\n| one two |');
  });

  it('fills up short rows', () => {
    expect(md('<table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table>'))
      .toBe('| a | b |\n| --- | --- |\n| c |  |');
  });
});
