/**
 * TEXT(value, "#,##0") groups thousands and shows no decimals: the value is
 * rounded to a whole number, as in other spreadsheets.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function text(value: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, value);
  model.setCell(id, 0, 1, '=TEXT(A1,"#,##0")');
  return model.getCell(id, 0, 1)?.computedValue;
}

// The grouping separator follows the runtime's locale, as it did before.
const grouped = (n: number) => n.toLocaleString();

describe('TEXT with "#,##0"', () => {
  it('rounds away the decimals', () => {
    expect(text('1234.567')).toBe(grouped(1235));
    expect(text('1234.4')).toBe(grouped(1234));
    expect(text('1234567.5')).toBe(grouped(1234568));
  });

  it('rounds a negative value', () => {
    expect(text('-9876.6')).toBe(grouped(-9877));
  });

  it('leaves whole numbers as they were', () => {
    expect(text('1234567')).toBe(grouped(1234567));
    expect(text('0')).toBe('0');
  });
});
