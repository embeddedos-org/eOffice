/**
 * FIND / SEARCH must return #VALUE! when start_num < 1.
 *
 * Excel and Google Sheets require start_num >= 1.  The implementation
 * subtracts 1 to convert to a 0-based index but did not validate the
 * original value, so start_num of 0 or negative silently searched from
 * the beginning of the string instead of returning an error.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function evalFormula(formula: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, formula);
  return model.getCell(id, 0, 0)?.computedValue;
}

describe('FIND/SEARCH start_num validation', () => {
  it('FIND with start_num=0 returns #VALUE!', () => {
    expect(evalFormula('=FIND("a","abc",0)')).toBe('#VALUE!');
  });

  it('FIND with negative start_num returns #VALUE!', () => {
    expect(evalFormula('=FIND("a","abc",-5)')).toBe('#VALUE!');
  });

  it('SEARCH with start_num=0 returns #VALUE!', () => {
    expect(evalFormula('=SEARCH("A","abc",0)')).toBe('#VALUE!');
  });

  it('FIND with start_num=1 still works', () => {
    expect(evalFormula('=FIND("a","abc",1)')).toBe(1);
  });

  it('FIND with start_num=2 finds from position 2', () => {
    expect(evalFormula('=FIND("b","abc",2)')).toBe(2);
  });

  it('FIND without start_num defaults to 1', () => {
    expect(evalFormula('=FIND("b","abc")')).toBe(2);
  });

  // A nonnumeric start_num becomes NaN after the -1 conversion. NaN < 0 is
  // false, so it slipped past the guard and indexOf coerced the offset to 0,
  // reporting a match at position 1 where Excel returns #VALUE!.
  it('FIND with nonnumeric start_num returns #VALUE! rather than a match', () => {
    expect(evalFormula('=FIND("a","abc","x")')).toBe('#VALUE!');
  });

  it('SEARCH with nonnumeric start_num returns #VALUE! rather than a match', () => {
    expect(evalFormula('=SEARCH("A","abc","x")')).toBe('#VALUE!');
  });

  it('FIND with a non-finite start_num returns #VALUE!', () => {
    expect(evalFormula('=FIND("a","abc",1e999)')).toBe('#VALUE!');
  });
});
