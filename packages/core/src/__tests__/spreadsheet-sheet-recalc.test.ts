/**
 * Adding or removing a sheet recomputes the formulas that name it.
 * Before the fix, addSheet() and removeSheet() did not recalculate, so a
 * formula that read a removed sheet kept its old value, and one that named
 * a sheet added later kept #REF!, until some other cell was edited.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function shown(model: SpreadsheetModel, sheetId: string, row: number, col: number): unknown {
  return model.getCell(sheetId, row, col)?.computedValue;
}

describe('formulas that name another sheet', () => {
  it('show #REF! as soon as that sheet is removed', () => {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    const data = model.addSheet('Data');
    model.setCell(data.id, 0, 0, '5');
    model.setCell(main, 0, 0, '=Data!A1');
    expect(shown(model, main, 0, 0)).toBe(5);

    expect(model.removeSheet(data.id)).toBe(true);
    expect(shown(model, main, 0, 0)).toBe('#REF!');
  });

  it('show the same value after removal as after a later edit', () => {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    const data = model.addSheet('Data');
    model.setCell(data.id, 0, 0, '5');
    model.setCell(data.id, 1, 0, '7');
    model.setCell(main, 0, 0, '=Data!A1');
    model.setCell(main, 0, 1, '=A1*2');
    model.setCell(main, 0, 2, '=SUM(Data!A1:A2)');
    expect(shown(model, main, 0, 2)).toBe(12);

    model.removeSheet(data.id);
    const afterRemove = [0, 1, 2].map((c) => shown(model, main, 0, c));
    model.setCell(main, 5, 5, 'x'); // any edit recalculates
    const afterEdit = [0, 1, 2].map((c) => shown(model, main, 0, c));
    expect(afterRemove).toEqual(afterEdit);
    expect(afterRemove[0]).toBe('#REF!');
  });

  it('resolve as soon as a sheet with that name is added', () => {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    model.setCell(main, 0, 0, '=Data!A1');
    expect(shown(model, main, 0, 0)).toBe('#REF!');

    const data = model.addSheet('Data');
    // The new sheet is empty, and an empty cell reads as 0.
    expect(shown(model, main, 0, 0)).toBe(0);
    model.setCell(data.id, 0, 0, '9');
    expect(shown(model, main, 0, 0)).toBe(9);
  });

  it('removing a sheet that no formula names leaves other values alone', () => {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    const spare = model.addSheet('Spare');
    model.setCell(main, 0, 0, '4');
    model.setCell(main, 0, 1, '=A1+1');
    model.removeSheet(spare.id);
    expect(shown(model, main, 0, 1)).toBe(5);
  });

  it('a refused removal (last sheet, unknown id) changes nothing', () => {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    model.setCell(main, 0, 0, '=1+1');
    expect(model.removeSheet('no-such-id')).toBe(false);
    expect(model.removeSheet(main)).toBe(false);
    expect(shown(model, main, 0, 0)).toBe(2);
  });

  it('adding a sheet to a workbook with no formulas works as before', () => {
    const model = new SpreadsheetModel();
    const sheet = model.addSheet('Notes');
    expect(model.getSheetCount()).toBe(2);
    expect(model.getSheet(sheet.id)?.name).toBe('Notes');
  });
});
