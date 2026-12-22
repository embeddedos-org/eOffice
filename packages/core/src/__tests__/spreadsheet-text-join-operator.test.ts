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

describe('SpreadsheetModel - joining text with &', () => {
  const cells = { A1: 'Ada', B1: 'Lovelace', C1: '10', C2: '4', C3: '3', D1: 'a&b' };

  it.each([
    ['=A1&" "&B1', 'Ada Lovelace'],
    ['="a"&"b"', 'ab'],
    ['="Total: "&C1+C2', 'Total: 14'],
    ['=LEFT(A1,1)&UPPER(B1)', 'ALOVELACE'],
    ['=("a"&"b")&1', 'ab1'],
    ['=A1&E9&"!"', 'Ada!'],
    ['=IF(A1&B1="AdaLovelace","y","n")', 'y'],
    ['=IF(C1>5,C1&" items","none")', '10 items'],
    ['=COUNTIF(C1:C3,">"&C3)', 2],
    ['=SUMIF(C1:C3,"<"&C1)', 7],
    ['=A1&', '#ERROR!'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('keeps an & that is inside text', () => {
    expect(calc('="R&D"')).toBe('R&D');
    expect(calc('=UPPER(D1)', cells)).toBe('A&B');
  });
});
