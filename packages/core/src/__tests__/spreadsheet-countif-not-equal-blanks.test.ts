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

describe('SpreadsheetModel - COUNTIF "<>" and blank cells', () => {
  // A3 was never set, A4 was emptied, A5 is a formula that returns "".
  const cells = { A1: 'done', A2: 'open', A4: '', A5: '=""' };

  it.each([
    ['=COUNTIF(A1:A5,"<>done")', 4],
    ['=COUNTIF(A3:A5,"<>done")', 3],
    ['=COUNTIF(A1:A5,"<>")', 2],
    ['=COUNTIF(A1:A5,"done")', 1],
    ['=COUNTIF(A1:A5,"<5")', 0],
    ['=COUNTIF(A1:B2,"<>open")', 3],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });
});
