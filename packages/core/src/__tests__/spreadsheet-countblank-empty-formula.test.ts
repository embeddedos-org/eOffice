/**
 * COUNTBLANK counts the cells that show nothing: cells never set, cells set
 * to empty text, and cells whose formula returns empty text, as in other
 * spreadsheets. A formula that returns 0 or text is not blank.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function countBlank(values: string[]): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  values.forEach((v, row) => {
    if (v !== '<unset>') model.setCell(id, row, 0, v); // column A
  });
  model.setCell(id, 0, 1, `=COUNTBLANK(A1:A${values.length})`);
  return model.getCell(id, 0, 1)?.computedValue;
}

describe('COUNTBLANK', () => {
  it('counts a formula whose result is empty text', () => {
    expect(countBlank(['=IF(1>2,"x","")', '5'])).toBe(1);
  });

  it('counts empty-text formulas together with unset and empty cells', () => {
    expect(countBlank(['=IF(1>2,"x","")', '', '<unset>', 'a'])).toBe(3);
  });

  it('does not count a formula that returns 0 or text', () => {
    expect(countBlank(['=1-1', '=IF(1<2,"x","")', '<unset>'])).toBe(1);
  });

  it('still counts unset and empty cells and skips values', () => {
    expect(countBlank(['<unset>', '', '0', 'text'])).toBe(2);
  });
});
