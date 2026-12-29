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

describe('SpreadsheetModel - TEXT number formats', () => {
  it.each([
    ['=TEXT(1234.5,"#,##0.00")', '1,234.50'],
    ['=TEXT(1234567,"#,##0.0")', '1,234,567.0'],
    ['=TEXT(1234.5,"$#,##0.00")', '$1,234.50'],
    ['=TEXT(-1234.5,"$#,##0.00")', '-$1,234.50'],
    ['=TEXT(5.6,"0")', '6'],
    ['=TEXT(1.25,"0.0")', '1.3'],
    ['=TEXT(1.25,"0.000")', '1.250'],
    ['=TEXT(7,"000")', '007'],
    ['=TEXT(0.1234,"0.0%")', '12.3%'],
    ['=TEXT(-0.2,"0")', '0'],
  ])('%s', (formula, expected) => {
    expect(calc(formula)).toBe(expected);
  });

  it('leaves the formats it does not know, and text, as they were', () => {
    expect(calc('=TEXT(5,"yyyy-mm-dd")')).toBe('5');
    expect(calc('=TEXT("pending","0.0")')).toBe('pending');
  });
});
