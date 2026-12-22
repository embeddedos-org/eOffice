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

describe('SpreadsheetModel - the ^ operator', () => {
  const cells = { A1: '10', A2: '2', B1: 'x^2' };

  it.each([
    ['=A1^2', 100],
    ['=A1^A2+1', 101],
    ['=100*(1+0.5)^2', 225],
    ['=2*3^2', 18],
    ['=18/3^2', 2],
    ['=2^-1', 0.5],
    ['=2^3^2', 64],
    ['=-A2^2', 4],
    ['=1-A2^2', -3],
    ['=SUM(A1:A2)^2', 144],
    ['=(A1-A2)^(1+1)', 64],
    ['=IF(A1^2>99,"y","n")', 'y'],
    ['=0^-1', '#ERROR!'],
    ['="a"^2', '#ERROR!'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('leaves ^ in text alone', () => {
    expect(calc('=UPPER(B1)', cells)).toBe('X^2');
    expect(calc('="a^b"')).toBe('a^b');
  });
});
