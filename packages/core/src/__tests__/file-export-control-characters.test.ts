/**
 * XML does not allow most control characters. One of them in the text makes
 * the whole exported file unreadable, so the exports must leave them out.
 */
import { describe, it, expect, vi } from 'vitest';

let written = '';
vi.stubGlobal('Blob', class {
  constructor(parts: string[]) { written = parts.join(''); }
});
URL.createObjectURL = () => 'blob:mock-url';
URL.revokeObjectURL = () => {};
vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

import { exportToDocx, exportToPptx, exportToXlsx } from '../file-export';

/** Parse the exported file and return its text, or throw if it is not XML. */
function parsedText(): string {
  const doc = new DOMParser().parseFromString(written, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('not well-formed XML');
  return doc.documentElement.textContent ?? '';
}

describe('exports with control characters in the text', () => {
  it('Word: writes a readable file', () => {
    exportToDocx('Doc', '<p>one\u000Btwo</p>');
    expect(parsedText()).toContain('one two');
  });

  it('PowerPoint: writes a readable file', () => {
    exportToPptx('Deck', [{ title: 'a\u000Bb', content: 'c\u0001d' }]);
    expect(parsedText()).toContain('a b');
  });

  it('Excel: writes a readable file', () => {
    exportToXlsx('Sheet', [['a\u0000b']]);
    expect(parsedText()).toContain('a b');
  });

  it('keeps tabs and ordinary text', () => {
    exportToXlsx('Sheet', [['a\tb é 😀']]);
    expect(parsedText()).toContain('a\tb é 😀');
  });
});
