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

describe('SpreadsheetModel - comparing with empty text', () => {
  const cells = { A1: '0', C1: 'x', C2: '', D1: '=""', D2: '=1-1' };

  it.each([
    ['=IF(A1="","missing","ok")', 'ok'],
    ['=IF(""=A1,"missing","ok")', 'ok'],
    ['=IF(A1<>"","ok","missing")', 'ok'],
    ['=IF(D2="","missing","ok")', 'ok'],
    ['=IF(0="","missing","ok")', 'ok'],
    ['=IF(B1="","missing","ok")', 'missing'],
    ['=IF(C2="","missing","ok")', 'missing'],
    ['=IF(D1="","missing","ok")', 'missing'],
    ['=IF(C1="","missing","ok")', 'ok'],
    ['=IF(B1<>"","ok","missing")', 'missing'],
    ['=IF(B1=0,"zero","other")', 'zero'],
    ['=IF(""="","y","n")', 'y'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });
});
