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

describe('SpreadsheetModel - MID start position', () => {
  it.each([
    ['=MID("hello",0,3)', '#VALUE!'],
    ['=MID("hello",-1,3)', '#VALUE!'],
    ['=MID("hello","x",3)', '#VALUE!'],
    ['=MID("hello",1,3)', 'hel'],
    ['=MID("hello",2,3)', 'ell'],
    ['=MID("hello",9,3)', ''],
  ])('%s', (formula, expected) => {
    expect(calc(formula)).toBe(expected);
  });
});
