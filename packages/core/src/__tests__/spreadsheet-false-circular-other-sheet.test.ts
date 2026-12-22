import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - dependencies on another sheet', () => {
  function setup() {
    const model = new SpreadsheetModel();
    const main = model.sheets[0];
    main.name = 'Main';
    return { model, main, data: model.addSheet('Data') };
  }

  it('does not read Data!AB1:AC9 as B1:AC9 on its own sheet', () => {
    const { model, main, data } = setup();
    model.setCell(data.id, 0, 27, '5');
    model.setCell(main.id, 1, 1, '=SUM(Data!AB1:AC9)');
    expect(model.getCell(main.id, 1, 1)?.computedValue).toBe(5);
  });

  it('does not read Data!A10:A12 as Data!A1', () => {
    const { model, main, data } = setup();
    model.setCell(data.id, 9, 0, '6');
    model.setCell(main.id, 0, 0, '=SUM(Data!A10:A12)');
    model.setCell(data.id, 0, 0, '=Main!A1');
    expect(model.getCell(main.id, 0, 0)?.computedValue).toBe(6);
    expect(model.getCell(data.id, 0, 0)?.computedValue).toBe(6);
  });

  it('still reports a real cycle between sheets', () => {
    const { model, main, data } = setup();
    model.setCell(main.id, 0, 0, '=SUM(Data!AA10:AA12)');
    model.setCell(data.id, 10, 26, '=Main!A1');
    expect(model.getCell(main.id, 0, 0)?.computedValue).toBe('#CIRCULAR!');
  });
});
