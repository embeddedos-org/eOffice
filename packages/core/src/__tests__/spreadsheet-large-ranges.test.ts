import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - ranges with many cells', () => {
  const ROWS = 130_000;

  it.each([
    [`=SUM(A1:A${ROWS})`, ROWS + 1],
    [`=COUNT(A1:A${ROWS})`, ROWS],
    [`=MAX(A1:A${ROWS})`, 2],
    [`=MIN(A1:A${ROWS})`, 1],
    [`=AVERAGE(A2:A${ROWS})`, 1],
  ])('%s', (formula, expected) => {
    const model = new SpreadsheetModel();
    model.importCSV('2\n' + '1\n'.repeat(ROWS - 1));
    model.setCell(model.activeSheetId, 0, 1, formula);
    expect(model.getCell(model.activeSheetId, 0, 1)?.computedValue).toBe(expected);
  });
});
