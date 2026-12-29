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

describe('SpreadsheetModel - calculated keys and indexes in lookups', () => {
  const cells = { A1: '1', A2: '2', A3: '3', B1: 'coffee', B2: 'tea', B3: 'milk', D1: '1' };

  it.each([
    ['=INDEX(A1:B3,MATCH("tea",B1:B3,0),1)', 2],
    ['=VLOOKUP(D1+1,A1:B3,2)', 'tea'],
    ['=VLOOKUP(2,A1:B3,D1+1)', 'tea'],
    ['=HLOOKUP(D1*1,A1:B3,D1+2)', 3],
    ['=INDEX(A1:B3,D1+1,D1+1)', 'tea'],
    ['=MATCH(D1+2,A1:A3,0)', 3],
    ['=MATCH(LOWER("MILK"),B1:B3,0)', 3],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('keeps plain keys and rejects an index that is not a number', () => {
    expect(calc('=VLOOKUP(3,A1:B3,2)', cells)).toBe('milk');
    expect(calc('=VLOOKUP(3,A1:B3,"x")', cells)).toBe('#VALUE!');
    expect(calc('=INDEX(A1:B3,D1-1,1)', cells)).toBe('#VALUE!');
  });
});
