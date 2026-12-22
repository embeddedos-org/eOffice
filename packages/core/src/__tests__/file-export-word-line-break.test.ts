/**
 * Bold and italic must continue after a line break inside the text.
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

describe('exportToDocx: a line break inside formatted text', () => {
  const run = (style: string, text: string) =>
    `<w:r><w:rPr>${style}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;

  it('keeps the second line bold', () => {
    expect(word('<p><b>one<br>two</b></p>')).toContain(run('<w:b/>', 'two'));
  });

  it('keeps the second line italic', () => {
    expect(word('<p><i>one<br>two</i></p>')).toContain(run('<w:i/>', 'two'));
  });

  it('ends the formatting at the closing tag', () => {
    expect(word('<p><b>one<br>two</b></p><p>three</p>'))
      .toContain('<w:r><w:t xml:space="preserve">three</w:t></w:r>');
  });
});
