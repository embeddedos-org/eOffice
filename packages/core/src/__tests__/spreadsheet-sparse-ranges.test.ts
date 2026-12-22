import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

/** Counts how many cell keys are looked up while a formula is entered. */
function enter(formula: string, cells: Record<string, string>) {
  const model = new SpreadsheetModel();
  const sheet = model.getActiveSheet();
  for (const [key, value] of Object.entries(cells)) {
    const [row, col] = key.split(':').map(Number);
    model.setCell(sheet.id, row, col, value);
  }
  let lookups = 0;
  sheet.cells = new Proxy(sheet.cells, {
    get(target, key) {
      lookups += 1;
      return Reflect.get(target, key);
    },
  });
  model.setCell(sheet.id, 0, 25, formula);
  return { value: model.getCell(sheet.id, 0, 25)?.computedValue, lookups };
}

describe('SpreadsheetModel - large ranges with few cells', () => {
  // Column A: 5, blank, a cleared cell, text, a formula showing "", and 7.
  const cells = { '0:0': '5', '2:0': '', '3:0': 'text', '4:0': '=""', '99999:0': '7', '99999:1': '3' };

  it.each([
    ['=SUM(A1:A100000)', 12],
    ['=COUNT(A1:A100000)', 2],
    ['=AVERAGE(A1:A100000)', 6],
    ['=MIN(A1:A100000)', 5],
    ['=MAX(A1:B100000)', 7],
    ['=COUNTA(A1:A100000)', 4],
    ['=SUMIF(A1:A100000,7,B1:B100000)', 3],
  ])('%s reads only the cells that exist', (formula, expected) => {
    const { value, lookups } = enter(formula, cells);
    expect(value).toBe(expected);
    expect(lookups).toBeLessThan(100);
  });

  it('pairs the two ranges of SUMIF by position', () => {
    const pairs = { '15000:1': '4', '15000:0': 'b', '3:0': 'b', '3:1': '1', '4:1': '9' };
    expect(enter('=SUMIF(A1:A20000,"b",B1:B20000)', pairs).value).toBe(5);
    expect(enter('=AVERAGEIF(A1:A20000,"b",B1:B20000)', pairs).value).toBe(2.5);
    expect(enter('=COUNTIF(A1:B20000,"b")', pairs).value).toBe(2);
  });

  it('gives the same results for a range that is full', () => {
    const model = new SpreadsheetModel();
    model.importCSV('1,2\n'.repeat(6000));
    model.setCell(model.activeSheetId, 0, 3, '=SUM(A1:B6000)');
    expect(model.getCell(model.activeSheetId, 0, 3)?.computedValue).toBe(18000);
  });
});
