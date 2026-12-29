/**
 * The items of an ordered list must keep their numbers in the Word export.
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

describe('exportToDocx: ordered lists', () => {
  it('numbers the items', () => {
    expect(paragraphs('<ol><li>one</li><li>two</li></ol>')).toEqual(['1. one', '2. two']);
  });

  it('starts each list at 1', () => {
    expect(paragraphs('<ol><li>a</li></ol><p>x</p><ol><li>b</li></ol>')).toEqual(['1. a', 'x', '1. b']);
  });

  it('continues after a nested bullet list', () => {
    const items = paragraphs('<ol><li>a<br><ul><li>b</li></ul></li><li>c</li></ol>');
    expect(items).toEqual(['1. a', '• b', '2. c']);
  });

  it('keeps bullets for unordered lists', () => {
    expect(paragraphs('<ul><li>one</li></ul>')).toEqual(['• one']);
  });
});
