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

describe('SpreadsheetModel - numbers with an exponent in a calculation', () => {
  const cells = { E1: '10', A1: '3' };

  it.each([
    ['=1e-5*2', 0.00002],
    ['=2*1.5E+3', 3000],
    ['=1e-3+1', 1.001],
    ['=1-1e-3', 0.999],
    ['=1e-5', 0.00001],
    ['=A1-5', -2],
    ['=E1-5', 5],
    ['=2*E1-5', 15],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBeCloseTo(expected, 10);
  });
});
