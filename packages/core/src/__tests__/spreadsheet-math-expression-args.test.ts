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

describe('SpreadsheetModel - calculations as arguments of numeric functions', () => {
  const cells = { A1: '10', A2: '4', A3: '3' };

  it.each([
    ['=ROUND(A1/3,2)', 3.33],
    ['=ROUND(SUM(A1:A3),-1)', 20],
    ['=ROUND(A1/3,1+1)', 3.33],
    ['=ROUNDUP(A1/3,0)', 4],
    ['=ROUNDDOWN(A2/A3,1)', 1.3],
    ['=ABS(A3-A1)', 7],
    ['=SQRT(A1+6)', 4],
    ['=POWER(A3-1,A2-1)', 8],
    ['=MOD(A1+1,A3)', 2],
    ['=INT(-A1/A2)', -3],
    ['=DATE(2020+4,1,1)', '2024-01-01'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('keeps plain numbers, references and text errors as before', () => {
    expect(calc('=ROUND(2.567,1)')).toBe(2.6);
    expect(calc('=ABS(A1)', { A1: '-5' })).toBe(5);
    expect(calc('=ABS("abc")')).toBe('#ERROR!');
  });
});
