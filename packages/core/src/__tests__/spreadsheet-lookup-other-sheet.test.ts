import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

/** Two sheets, Main and Data; keys of Data's cells start with "Data!". */
function twoSheets(cells: Record<string, string>) {
  const model = new SpreadsheetModel();
  const main = model.sheets[0];
  const data = model.addSheet('Data');
  for (const [key, value] of Object.entries(cells)) {
    const [sheet, ref] = key.includes('!') ? [data, key.split('!')[1]] : [main, key];
    model.setCell(sheet.id, Number(ref.slice(1)) - 1, ref.charCodeAt(0) - 65, value);
  }
  return { model, main, data };
}

describe('SpreadsheetModel - lookups in another sheet', () => {
  const table = { 'Data!A1': '7', 'Data!B1': 'seven', 'Data!A2': '8', 'Data!B2': 'eight' };

  function show(formula: string) {
    // Main has other values in the same cells, so reading the wrong sheet shows.
    const { model, main } = twoSheets({ ...table, A1: '8', B1: 'wrong' });
    model.setCell(main.id, 9, 9, formula);
    return model.getCell(main.id, 9, 9)?.computedValue;
  }

  it.each([
    ['=VLOOKUP(8,Data!A1:B2,2)', 'eight'],
    ['=HLOOKUP(7,Data!A1:B2,2)', 8],
    ['=INDEX(Data!A1:B2,1,2)', 'seven'],
    ['=MATCH(8,Data!A1:A2,0)', 2],
    ['=COUNTBLANK(Data!A1:B3)', 2],
    ['=VLOOKUP(8,A1:B2,2)', 'wrong'],
    ['=VLOOKUP(8,Nope!A1:B2,2)', '#REF!'],
    ['=VLOOKUP(8,"x",2)', '#ERROR!'],
  ])('%s', (formula, expected) => {
    expect(show(formula)).toBe(expected);
  });

  it('follows changes on the other sheet', () => {
    const { model, main, data } = twoSheets({ ...table, C1: '=VLOOKUP(8,Data!A1:B2,2)' });
    model.setCell(data.id, 1, 1, '=CONCATENATE("EI","GHT")');
    expect(model.getCell(main.id, 0, 2)?.computedValue).toBe('EIGHT');
  });
});
