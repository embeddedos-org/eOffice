import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - CSV export and cells without content', () => {
  it('ignores a cleared cell and a formatted blank cell', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, 'a');
    model.setCell(id, 3, 3, 'gone');
    model.setCell(id, 3, 3, '');
    model.setCellFormat(id, 5, 1, { bold: true });
    expect(model.exportCSV()).toBe('a');
  });

  it('keeps blank cells between data, and formulas that show nothing', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 1, 1, 'b');
    expect(model.exportCSV()).toBe(',\n,b');
    model.setCell(id, 1, 2, '=""');
    expect(model.exportCSV()).toBe(',,\n,b,');
  });

  it('is empty for a sheet with only cleared cells', () => {
    const model = new SpreadsheetModel();
    model.setCell(model.activeSheetId, 2, 2, '');
    expect(model.exportCSV()).toBe('');
  });
});
