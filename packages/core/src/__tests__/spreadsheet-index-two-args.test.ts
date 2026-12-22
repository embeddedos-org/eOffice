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

describe('SpreadsheetModel - INDEX with one index', () => {
  const cells = { A1: '10', A2: '4', A3: '3', B1: 'x', B2: 'y' };

  it.each([
    ['=INDEX(A1:A3,2)', 4],
    ['=INDEX(A1:B1,2)', 'x'],
    ['=INDEX(A1:B2,2)', 4],
    ['=INDEX(A1:A3,9)', '#REF!'],
    ['=INDEX(A1:B1,3)', '#REF!'],
    ['=INDEX(A1:A3,0)', '#VALUE!'],
    ['=INDEX(A1:B2,2,2)', 'y'],
    ['=INDEX(A1:A3)', '#ERROR!'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });
});
