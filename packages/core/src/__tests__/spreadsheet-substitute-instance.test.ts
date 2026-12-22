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

describe('SpreadsheetModel - SUBSTITUTE instance number', () => {
  it.each([
    ['=SUBSTITUTE("1-2-3","-","/",1)', '1/2-3'],
    ['=SUBSTITUTE("1-2-3","-","/",2)', '1-2/3'],
    ['=SUBSTITUTE("1-2-3","-","/",5)', '1-2-3'],
    ['=SUBSTITUTE("1-2-3","-","/",0)', '#VALUE!'],
    ['=SUBSTITUTE("1-2-3","-","/","x")', '#VALUE!'],
    ['=SUBSTITUTE("1-2-3","-","/")', '1/2/3'],
    ['=SUBSTITUTE("aXXbXXc","XX","",2)', 'aXXbc'],
  ])('%s', (formula, expected) => {
    expect(calc(formula)).toBe(expected);
  });
});
