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

describe('SpreadsheetModel - text that Number() would accept', () => {
  const cells = { A1: '1', A2: '0x10', A3: '   ', B1: 'Infinity', B2: '0b11' };

  it.each([
    ['=SUM(A1:A2)', 1],
    ['=SUM(A1:B1)', 1],
    ['=COUNT(A1:B3)', 1],
    ['=AVERAGE(A1,A3)', 1],
    ['=MAX(A1:B2)', 1],
    ['=SUMIF(A1:A3,"0x10",A1:A3)', 0],
    ['=AVERAGEIF(A1:A3,"<>zzz",A1:A3)', 1],
    ['=COUNTIF(A1:A3,"0x10")', 1],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('still reads every way of writing a decimal number', () => {
    const numbers = { A1: '1', A2: '-2.5', A3: '.5', A4: ' 3 ', A5: '1e2', A6: '+4', A7: '5.' };
    expect(calc('=SUM(A1:A7)', numbers)).toBe(111);
    expect(calc('=COUNT(A1:A7)', numbers)).toBe(7);
  });
});
