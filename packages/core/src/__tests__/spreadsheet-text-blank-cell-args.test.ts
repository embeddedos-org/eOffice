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

describe('SpreadsheetModel - blank cells in text functions', () => {
  // A1 is never set, A2 is set and then emptied.
  const cells = { A2: '', B1: 'x0y', B2: '0' };

  it.each([
    ['=LEFT(A1,1)', ''],
    ['=LEFT(A2,1)', ''],
    ['=RIGHT(A1,1)', ''],
    ['=MID(A1,1,1)', ''],
    ['=PROPER(A1)', ''],
    ['=SUBSTITUTE(A1,"0","z")', ''],
    ['=SUBSTITUTE(B1,A1,"z")', 'x0y'],
    ['=SUBSTITUTE(B1,"0",A1)', 'xy'],
    ['=FIND("0",A1)', '#VALUE!'],
    ['=SEARCH("0",A1)', '#VALUE!'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('still reads a cell that holds 0 as "0"', () => {
    expect(calc('=LEFT(B2,1)', cells)).toBe('0');
    expect(calc('=FIND("0",B2)', cells)).toBe(1);
  });
});
