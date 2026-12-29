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

describe('SpreadsheetModel - literal * and ? in criteria', () => {
  const cells = { A1: '*', A2: '5*', A3: 'why?', A4: 'plain', A5: 'a~b*', B1: '1', B2: '2', B3: '4', B4: '8', B5: '16' };

  it.each([
    ['=COUNTIF(A1:A5,"~*")', 1],
    ['=COUNTIF(A1:A5,"*~*")', 3],
    ['=COUNTIF(A1:A5,"*~?")', 1],
    ['=COUNTIF(A1:A5,"a~~b*")', 1],
    ['=COUNTIF(A1:A5,"*")', 5],
    ['=COUNTIF(A1:A5,"p?ain")', 1],
    ['=SUMIF(A1:A5,"?~*",B1:B5)', 2],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });
});
