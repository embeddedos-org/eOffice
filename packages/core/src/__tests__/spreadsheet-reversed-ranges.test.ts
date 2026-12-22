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

describe('SpreadsheetModel - ranges with the corners reversed', () => {
  const cells = { A1: '10', A2: '4', A3: '3', B1: '1', B2: 'x' };

  it.each([
    ['=SUM(A3:A1)', 17],
    ['=SUM(B1:A3)', 18],
    ['=AVERAGE(A2:A1)', 7],
    ['=COUNTA(A3:A1)', 3],
    ['=COUNTBLANK(B3:A1)', 1],
    ['=SUMIF(A3:A1,">3")', 14],
    ['=VLOOKUP(4,B3:A1,2)', 'x'],
    ['=INDEX(A3:A1,1,1)', 10],
    ['=MATCH(4,A3:A1,0)', 2],
    ['=SUM(A1:A3)', 17],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });
});
