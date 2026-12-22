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

describe('SpreadsheetModel - calculated criteria', () => {
  const cells = { A1: '10', A2: '4', A3: '3', B1: '3' };

  it.each([
    ['=COUNTIF(A1:A3,CONCATENATE(">",B1))', 2],
    ['=SUMIF(A1:A3,CONCATENATE(">",B1))', 14],
    ['=AVERAGEIF(A1:A3,CONCATENATE(">",B1))', 7],
    ['=COUNTIF(A1:A3,B1+1)', 1],
    ['=SUMIF(A1:A3,MAX(A1:A3))', 10],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('keeps literal criteria as they are', () => {
    expect(calc('=COUNTIF(A1:A3,">3")', cells)).toBe(2);
    expect(calc('=COUNTIF(A1:A2,"a-b")', { A1: 'a-b', A2: 'c' })).toBe(1);
  });
});
