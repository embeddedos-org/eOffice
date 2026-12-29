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

describe('SpreadsheetModel - calculations as arguments of text functions', () => {
  const cells = { A1: 'hello world', A2: '10', A3: 'a-b' };

  it.each([
    ['=UPPER(LEFT(A1,3))', 'HEL'],
    ['=LEN(UPPER(A1))', 11],
    ['=CONCATENATE(A2+1," items")', '11 items'],
    ['=TRIM(CONCATENATE(" a ","b "))', 'a b'],
    ['=LEFT(A1,FIND(" ",A1)-1)', 'hello'],
    ['=RIGHT(A1,LEN(A1)-FIND(" ",A1))', 'world'],
    ['=MID(A1,1+6,A2/2)', 'world'],
    ['=PROPER(LOWER("ABC DEF"))', 'Abc Def'],
    ['=SUBSTITUTE(LOWER("A-B"),"-","+")', 'a+b'],
    ['=TEXT(A2/3,"0.00")', '3.33'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('does not calculate inside text', () => {
    expect(calc('=UPPER(A3)', cells)).toBe('A-B');
    expect(calc('=UPPER("1-2*(x)")')).toBe('1-2*(X)');
    expect(calc('=SUBSTITUTE("2024-01-05","-","/")')).toBe('2024/01/05');
  });
});
