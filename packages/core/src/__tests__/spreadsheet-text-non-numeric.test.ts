import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

/** The value `formula` shows in Z99 of the first sheet, with `cells` filled in. */
function calc(formula: string, cells: Record<string, string> = {}): string | number | undefined {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  for (const [ref, value] of Object.entries(cells)) {
    model.setCell(id, Number(ref.slice(1)) - 1, ref.charCodeAt(0) - 65, value);
  }
  model.setCell(id, 98, 25, formula);
  return model.getCell(id, 98, 25)?.computedValue;
}

describe('SpreadsheetModel - TEXT with a value that is not a number', () => {
  it.each(['0.00', '0%', '0.00%', '#,##0'])('returns the text for format %s', (format) => {
    expect(calc(`=TEXT(A1,"${format}")`, { A1: 'pending' })).toBe('pending');
  });

  it('still formats numbers', () => {
    expect(calc('=TEXT(A1,"0.00")', { A1: '2.5' })).toBe('2.50');
    expect(calc('=TEXT(A1,"0%")', { A1: '0.5' })).toBe('50%');
  });
});
