/**
 * PROPER should capitalise the first letter after every non-letter character,
 * matching Excel / Google Sheets behaviour.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function sheet(cells: Record<string, string>): (addr: string) => unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  const pos = (addr: string) => ({ col: addr.charCodeAt(0) - 65, row: Number(addr.slice(1)) - 1 });
  for (const [addr, value] of Object.entries(cells)) {
    const { row, col } = pos(addr);
    model.setCell(id, row, col, value);
  }
  return (addr: string) => {
    const { row, col } = pos(addr);
    return model.getCell(id, row, col)?.computedValue;
  };
}

describe('PROPER capitalises after non-letter characters', () => {
  it('capitalises after a hyphen', () => {
    const get = sheet({ A1: '=PROPER("hello-world")' });
    expect(get('A1')).toBe('Hello-World');
  });

  it('capitalises after an apostrophe', () => {
    const get = sheet({ A1: '=PROPER("it\'s a test")' });
    expect(get('A1')).toBe('It\'S A Test');
  });

  it('handles a simple space-separated string', () => {
    const get = sheet({ A1: '=PROPER("foo bar")' });
    expect(get('A1')).toBe('Foo Bar');
  });

  it('lowercases letters that are not after a non-letter', () => {
    const get = sheet({ A1: '=PROPER("ALL CAPS")' });
    expect(get('A1')).toBe('All Caps');
  });

  // An ASCII-only letter class would split these words at the accented letter and
  // capitalise the remainder, e.g. "ni\u00f1O" / "Caf\u00e9Ine". These assertions pin the
  // Unicode-aware behaviour, which master already got right for the leading letter.
  it('keeps an accented letter inside its word', () => {
    const get = sheet({ A1: '=PROPER("ni\u00f1o caf\u00e9ine")' });
    expect(get('A1')).toBe('Ni\u00f1o Caf\u00e9ine');
  });

  it('capitalises a word that begins with an accented letter', () => {
    const get = sheet({ A1: '=PROPER("\u00e9cole normale")' });
    expect(get('A1')).toBe('\u00c9cole Normale');
  });

  it('does not split a word on a non-ASCII letter such as eszett', () => {
    const get = sheet({ A1: '=PROPER("stra\u00dfe")' });
    expect(get('A1')).toBe('Stra\u00dfe');
  });

  it('still capitalises after a digit', () => {
    const get = sheet({ A1: '=PROPER("abc123def")' });
    expect(get('A1')).toBe('Abc123Def');
  });
});
