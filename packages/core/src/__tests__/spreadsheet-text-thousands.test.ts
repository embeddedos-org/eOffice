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

// The grouping separator and the digits themselves follow the runtime's
// locale, as they did before. Every expectation below is built with this
// helper rather than written out: under a locale with non-ASCII digits
// (ar-EG) a literal '0' does not match, because (0).toLocaleString() is '٠'.
const grouped = (n: number) => n.toLocaleString();

// Formats other than '#,##0' are fixed ASCII and do not use toLocaleString.
function formatted(value: string, format: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, value);
  model.setCell(id, 0, 1, `=TEXT(A1,"${format}")`);
  return model.getCell(id, 0, 1)?.computedValue;
}

describe('TEXT with "#,##0"', () => {
  it('rounds away the decimals', () => {
    expect(text('1234.567')).toBe(grouped(1235));
    expect(text('1234.4')).toBe(grouped(1234));
    expect(text('1234567.5')).toBe(grouped(1234568));
  });

  it('rounds a half away from zero', () => {
    expect(text('1234.5')).toBe(grouped(1235));
    expect(text('1235.5')).toBe(grouped(1236));
  });

  it('rounds a negative value', () => {
    expect(text('-9876.6')).toBe(grouped(-9877));
  });

  it('leaves whole numbers as they were', () => {
    expect(text('1234567')).toBe(grouped(1234567));
    expect(text('0')).toBe(grouped(0));
  });
});

// The other recognised formats are documented alongside '#,##0' in
// packages/core/README.md; these assertions back the rows of that table.
describe('TEXT with the other recognised formats', () => {
  it('formats with a fixed number of decimals', () => {
    expect(formatted('1234.567', '0.00')).toBe('1234.57');
  });

  it('formats percentages', () => {
    expect(formatted('0.125', '0%')).toBe('13%');
    expect(formatted('0.125', '0.00%')).toBe('12.50%');
  });

  it('returns the value as text for an unrecognised format', () => {
    expect(formatted('hello', '@')).toBe('hello');
  });
});
