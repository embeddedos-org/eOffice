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

describe('SpreadsheetModel - a comparison as a formula', () => {
  const cells = { A1: '10', B1: '4', C1: 'Yes', D1: '=A1>B1' };

  it.each([
    ['=A1>B1', 'TRUE'],
    ['=A1<=B1', 'FALSE'],
    ['=A1=B1', 'FALSE'],
    ['=A1<>B1', 'TRUE'],
    ['=C1="yes"', 'TRUE'],
    ['=SUM(A1:B1)>=14', 'TRUE'],
    ['=IF(A1>5,A1>B1,"")', 'TRUE'],
    ['=IF(D1,"y","n")', 'y'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('leaves operators inside text and inside calls alone', () => {
    expect(calc('="a>b"')).toBe('a>b');
    expect(calc('=IF(A1>5,"<b>","")', cells)).toBe('<b>');
    expect(calc('=COUNTIF(A1:B1,">5")', cells)).toBe(1);
  });
});
