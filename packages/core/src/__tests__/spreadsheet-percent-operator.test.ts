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

describe('SpreadsheetModel - percentages in formulas', () => {
  const cells = { A1: '50', B1: '8', C1: 'half%' };

  it.each([
    ['=20%', 0.2],
    ['=A1*20%', 10],
    ['=A1*(1+B1%)', 54],
    ['=100-10%', 99.9],
    ['=-50%', -0.5],
    ['=(A1+B1)%', 0.58],
    ['=ROUND(12.5%,2)', 0.13],
    ['=IF(A1%=0.5,"y","n")', 'y'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('leaves % in text alone', () => {
    expect(calc('="20%"')).toBe('20%');
    expect(calc('=UPPER(C1)', cells)).toBe('HALF%');
    expect(calc('=TEXT(0.5,"0%")')).toBe('50%');
  });
});
