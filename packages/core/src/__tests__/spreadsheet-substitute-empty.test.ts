import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SUBSTITUTE with empty old_text', () => {
  it('returns the original text when old_text is empty', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, 'hello');
    model.setCell(id, 0, 1, '=SUBSTITUTE(A1,"","x")');
    const cell = model.getCell(id, 0, 1);
    expect(cell?.computedValue).toBe('hello');
  });

  it('replaces normally when old_text is non-empty', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, 'hello');
    model.setCell(id, 0, 1, '=SUBSTITUTE(A1,"l","r")');
    const cell = model.getCell(id, 0, 1);
    expect(cell?.computedValue).toBe('herro');
  });
});
