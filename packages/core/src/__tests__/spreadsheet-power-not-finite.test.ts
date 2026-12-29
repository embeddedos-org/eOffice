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

describe('SpreadsheetModel - results that are not finite numbers', () => {
  it.each([
    ['=POWER(-8,0.5)', '#ERROR!'],
    ['=POWER(0,-1)', '#ERROR!'],
    ['=POWER(10,400)', '#ERROR!'],
    ['=IFERROR(POWER(-8,0.5),"n/a")', 'n/a'],
    ['=POWER(-8,2)', 64],
  ])('%s', (formula, expected) => {
    expect(calc(formula)).toBe(expected);
  });
});
