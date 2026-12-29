/**
 * Headings, quotes and other blocks must be paragraphs of their own in Word.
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

describe('exportToDocx: block elements', () => {
  it('ends the paragraph after a heading', () => {
    expect(paragraphs('<h2>Title</h2><p>Text</p>')).toEqual(['Title', 'Text']);
  });

  it('separates the first typed line from the next one', () => {
    expect(paragraphs('first<div>second</div><div>third</div>')).toEqual(['first', 'second', 'third']);
  });

  it('separates quotes, code blocks and nested lists', () => {
    expect(paragraphs('<blockquote>quote</blockquote>text<pre>code</pre>text')).toEqual(['quote', 'text', 'code', 'text']);
    expect(paragraphs('<ul><li>a<ul><li>b</li></ul></li></ul>')).toEqual(['• a', '• b']);
  });

  it('keeps the bullet on the line of its text', () => {
    expect(paragraphs('<ul><li><p>one</p></li><li>two</li></ul>')).toEqual(['• one', '• two']);
  });
});
