import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

describe('SpreadsheetModel - quoted sheet names', () => {
  function setup(name: string) {
    const model = new SpreadsheetModel();
    const main = model.activeSheetId;
    const other = model.addSheet(name);
    model.setCell(other.id, 0, 0, '5');
    model.setCell(other.id, 1, 0, '=A1+1');
    const show = (formula: string) => {
      model.setCell(main, 9, 9, formula);
      return model.getCell(main, 9, 9)?.computedValue;
    };
    return { model, main, other, show };
  }

  it('reads cells and ranges of a sheet with a space in its name', () => {
    const { show } = setup('Sheet 2');
    expect(show("='Sheet 2'!A1")).toBe(5);
    expect(show("='Sheet 2'!A1*2+1")).toBe(11);
    expect(show("=SUM('Sheet 2'!A1:A2)")).toBe(11);
    expect(show("=SUM('Sheet 2'!A1,'Sheet 2'!A2)")).toBe(11);
    expect(show("=COUNTA('Sheet 2'!A1:A3)")).toBe(2);
    expect(show("=COUNTA('Sheet 2'!A3)")).toBe(0);
    expect(show("=SUMIF('Sheet 2'!A1:A2,6)")).toBe(6);
    expect(show("=LEN('Sheet 2'!A3)")).toBe(0);
  });

  it('accepts a doubled quote in the name, and quotes around a plain name', () => {
    expect(setup("Bob's").show("='Bob''s'!A1")).toBe(5);
    expect(setup('Data').show("='Data'!A1")).toBe(5);
    expect(setup('Data').show('=Data!A1')).toBe(5);
  });

  it('shows #REF! for a quoted name that does not exist', () => {
    expect(setup('Sheet 2').show("='Sheet 9'!A1")).toBe('#REF!');
  });

  it('tracks dependencies through the quoted name', () => {
    const { model, main, other } = setup('Sheet 2');
    model.setCell(main, 0, 0, "='Sheet 2'!A2*10");
    model.setCell(other.id, 0, 0, '7');
    expect(model.getCell(main, 0, 0)?.computedValue).toBe(80);
    model.setCell(other.id, 0, 0, "='Sheet 1'!A1");
    expect(model.getCell(main, 0, 0)?.computedValue).toBe('#CIRCULAR!');
  });
});
