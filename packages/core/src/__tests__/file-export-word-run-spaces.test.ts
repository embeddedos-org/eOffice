/**
 * A space between two formatted words must not get lost.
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

describe('exportToDocx: spaces between formatted words', () => {
  it('keeps the space between bold and italic text', () => {
    expect(paragraphs('<p><b>Hello</b> <i>world</i></p>')).toEqual(['Hello world']);
  });

  it('keeps the space between two bold words', () => {
    expect(paragraphs('<p><b>Hello</b> <b>world</b></p>')).toEqual(['Hello world']);
  });

  it('does not write blank paragraphs', () => {
    expect(paragraphs('<p><b> </b></p><p>text</p>')).toEqual(['text']);
  });
});
