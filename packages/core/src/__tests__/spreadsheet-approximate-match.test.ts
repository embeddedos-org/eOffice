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

describe('SpreadsheetModel - approximate match in lookups', () => {
  const grades = { A1: '0', A2: '50', A3: '80', B1: 'F', B2: 'C', B3: 'A' };

  it.each([
    ['=VLOOKUP(65,A1:B3,2,TRUE)', 'C'],
    ['=VLOOKUP(65,A1:B3,2,1)', 'C'],
    ['=VLOOKUP(80,A1:B3,2,TRUE)', 'A'],
    ['=VLOOKUP(500,A1:B3,2,TRUE)', 'A'],
    ['=VLOOKUP(-1,A1:B3,2,TRUE)', '#N/A'],
    ['=VLOOKUP(65,A1:B3,2,FALSE)', '#N/A'],
    ['=VLOOKUP(65,A1:B3,2,0)', '#N/A'],
    ['=VLOOKUP(65,A1:B3,2)', '#N/A'],
    ['=MATCH(65,A1:A3,1)', 2],
    ['=MATCH(65,A1:A3,0)', '#N/A'],
    ['=MATCH(65,A1:A3)', '#N/A'],
    ['=MATCH(50,A1:A3,0)', 2],
  ])('%s', (formula, expected) => {
    expect(calc(formula, grades)).toBe(expected);
  });

  it('HLOOKUP looks along the first row', () => {
    const cells = { A1: '0', B1: '50', C1: '80', A2: 'F', B2: 'C', C2: 'A' };
    expect(calc('=HLOOKUP(65,A1:C2,2,TRUE)', cells)).toBe('C');
    expect(calc('=HLOOKUP(65,A1:C2,2,FALSE)', cells)).toBe('#N/A');
  });

  it('skips a text heading and blank cells, and compares text keys as text', () => {
    const cells = { A1: 'Limit', A2: '0', A4: '50', B1: 'Grade', B2: 'F', B4: 'C', D1: 'a', D2: 'm' };
    expect(calc('=VLOOKUP(65,A1:B5,2,TRUE)', cells)).toBe('C');
    expect(calc('=MATCH("Kiwi",D1:D2,1)', cells)).toBe(1);
  });

  it('MATCH with -1 reads a descending list', () => {
    const cells = { A1: '80', A2: '50', A3: '0' };
    expect(calc('=MATCH(65,A1:A3,-1)', cells)).toBe(1);
    expect(calc('=MATCH(90,A1:A3,-1)', cells)).toBe('#N/A');
  });
});
