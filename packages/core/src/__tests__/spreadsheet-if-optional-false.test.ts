/**
 * IF with two arguments (no false branch) must return FALSE when the
 * condition is false, matching Excel and Google Sheets behaviour.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function fresh(): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, '10'); // A1
  return { model, id };
}

describe('IF with optional false branch', () => {
  it('returns FALSE when condition is false and no third argument', () => {
    const { model, id } = fresh();
    model.setCell(id, 1, 0, '=IF(A1>100,"big")');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe(false);
  });

  it('returns the true branch when condition is true and no third argument', () => {
    const { model, id } = fresh();
    model.setCell(id, 1, 0, '=IF(A1>5,"big")');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('big');
  });

  it('still works with three arguments', () => {
    const { model, id } = fresh();
    model.setCell(id, 1, 0, '=IF(A1>100,"big","small")');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('small');
  });

  it('returns #ERROR! with zero arguments', () => {
    const { model, id } = fresh();
    model.setCell(id, 1, 0, '=IF(A1>5)');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('#ERROR!');
  });
});
