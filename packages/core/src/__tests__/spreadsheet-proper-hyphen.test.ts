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
});
