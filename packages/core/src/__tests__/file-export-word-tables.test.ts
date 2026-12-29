/**
 * Table cells must not run together in the Word export.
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

import { exportToDocx } from '../file-export';

/** The Word XML for `html`, after the title paragraph. */
function word(html: string): string {
  exportToDocx('Doc', html);
  return written.slice(written.indexOf('</w:p>') + '</w:p>'.length);
}

/** The text of each Word paragraph. */
function paragraphs(html: string): string[] {
  return [...word(html).matchAll(/<w:p>(.*?)<\/w:p>/gs)].map(([, p]) =>
    p.replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, ''));
}

describe('exportToDocx: tables', () => {
  const table = '<table class="editor-table"><tbody>'
    + '<tr><td>Name</td><td>Age</td></tr><tr><td><b>Ann</b></td><td><b>30</b></td></tr>'
    + '</tbody></table>';

  it('writes one line per row with a tab between cells', () => {
    expect(paragraphs(table)).toEqual(['Name\tAge', 'Ann\t30']);
  });

  it('separates the table from the text around it', () => {
    expect(paragraphs(`before${table}after`)).toEqual(['before', 'Name\tAge', 'Ann\t30', 'after']);
  });

  it('uses the Word tab element', () => {
    expect(word(table)).toContain('Name</w:t><w:tab/><w:t xml:space="preserve">Age');
  });
});
