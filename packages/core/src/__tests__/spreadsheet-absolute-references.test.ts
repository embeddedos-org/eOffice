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

describe('SpreadsheetModel - absolute references', () => {
  const cells = { A1: '10', A2: '4', A3: '3' };

  it.each([
    ['=$A$1', 10],
    ['=$A1+A$2', 14],
    ['=SUM($A$1:$A$3)', 17],
    ['=SUM(A$1:$A3)', 17],
    ['=IF($A$1>$A$2,"big","small")', 'big'],
  ])('%s', (formula, expected) => {
    expect(calc(formula, cells)).toBe(expected);
  });

  it('recalculates when the referenced formula cell changes', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    // C1 is entered first, so only a tracked dependency puts B1 before it.
    model.setCell(id, 0, 2, '=$B$1*2');
    model.setCell(id, 0, 1, '=$A$1+1');
    model.setCell(id, 0, 0, '5');
    expect(model.getCell(id, 0, 2)?.computedValue).toBe(12);
  });

  it('works with a sheet name and keeps the formula as typed', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    const data = model.addSheet('Data');
    model.setCell(data.id, 0, 0, '7');
    model.setCell(id, 0, 0, '=Data!$A$1');
    expect(model.getCell(id, 0, 0)?.computedValue).toBe(7);
    expect(model.getCell(id, 0, 0)?.formula).toBe('=Data!$A$1');
  });

  it('leaves "$" in quoted text alone', () => {
    expect(calc('=CONCATENATE("$A$1"," US$5")')).toBe('$A$1 US$5');
  });
});
