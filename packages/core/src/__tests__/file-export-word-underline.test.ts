/**
 * Underlined text must stay underlined in the Word export.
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

describe('exportToDocx: underline', () => {
  const run = (style: string, text: string) =>
    `<w:r><w:rPr>${style}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;

  it('underlines the text of <u>', () => {
    expect(word('<p><u>terms</u></p>')).toContain(run('<w:u w:val="single"/>', 'terms'));
  });

  it('combines with bold and ends at the closing tag', () => {
    const xml = word('<p><b><u>one</u> two</b></p>');
    expect(xml).toContain(run('<w:b/><w:u w:val="single"/>', 'one'));
    expect(xml).toContain(run('<w:b/>', ' two'));
  });

  it('does not take a bullet list for underline', () => {
    expect(word('<ul><li>one</li></ul>')).not.toContain('<w:u ');
  });
});
