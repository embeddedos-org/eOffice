import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - CSV with a byte order mark', () => {
  it('does not keep the mark in A1', () => {
    const model = new SpreadsheetModel();
    model.importCSV('\uFEFFName,Qty\r\ntea,2\r\n');
    expect(model.getCell(model.activeSheetId, 0, 0)?.value).toBe('Name');
    expect(model.exportCSV()).toBe('Name,Qty\ntea,2');
  });

  it('keeps the character anywhere else', () => {
    const model = new SpreadsheetModel();
    model.importCSV('a,\uFEFFb');
    expect(model.getCell(model.activeSheetId, 0, 1)?.value).toBe('\uFEFFb');
  });
});
