import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - cell addresses inside quoted text', () => {
  function enter(row: number, col: number, formula: string) {
    const model = new SpreadsheetModel();
    model.setCell(model.activeSheetId, row, col, formula);
    return model.getCell(model.activeSheetId, row, col)?.computedValue;
  }

  it('is not a reference to that cell', () => {
    expect(enter(0, 0, '=CONCATENATE("See A1"," below")')).toBe('See A1 below');
    expect(enter(1, 1, '=IF(A1>5,"check B2","ok")')).toBe('ok');
    expect(enter(0, 0, '="A1:A9"')).toBe('A1:A9');
  });

  it('still reports a real cycle next to quoted text', () => {
    expect(enter(0, 0, '=CONCATENATE("x",A1)')).toBe('#CIRCULAR!');
    expect(enter(0, 0, '=IF("a"="b","A2",A1)')).toBe('#CIRCULAR!');
  });
});
