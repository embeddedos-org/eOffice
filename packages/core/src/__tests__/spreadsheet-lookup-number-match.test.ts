/**
 * VLOOKUP, HLOOKUP and MATCH compare the lookup value with each cell the
 * same way: a number matches a cell that holds the same number however it
 * was typed ("2.50", "2.5", "=5/2"), text matches text without regard to
 * case, and a blank cell is not the number 0.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function evaluate(grid: string[][], formula: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  grid.forEach((row, r) => row.forEach((v, c) => model.setCell(id, r, c, v)));
  model.setCell(id, 9, 0, formula); // A10
  return model.getCell(id, 9, 0)?.computedValue;
}

/*
 * Column grid (rows 1-5):
 *        A       B
 *   1    2.50    tea
 *   2    3.50    cake
 *   3    =7/2    pie
 *   4    Abc     text
 *   5    (blank) none
 */
const column = [
  ['2.50', 'tea'],
  ['3.50', 'cake'],
  ['=7/2', 'pie'],
  ['Abc', 'text'],
  ['', 'none'],
];

/* The same values laid out as rows 1-2 for HLOOKUP. */
const row = [
  ['2.50', '3.50', '=7/2', 'Abc', ''],
  ['tea', 'cake', 'pie', 'text', 'none'],
];

describe('MATCH compares numbers as numbers', () => {
  it('finds a number typed with a trailing zero', () => {
    expect(evaluate(column, '=MATCH(2.5,A1:A5,0)')).toBe(1);
  });

  it('returns the first matching position, not a later formula cell', () => {
    expect(evaluate(column, '=MATCH(3.5,A1:A5,0)')).toBe(2);
  });

  it('works along a row', () => {
    expect(evaluate(row, '=MATCH(3.5,A1:E1,0)')).toBe(2);
  });

  it('still matches text without regard to case', () => {
    expect(evaluate(column, '=MATCH("abc",A1:A5,0)')).toBe(4);
  });

  it('does not match 0 to a blank cell', () => {
    expect(evaluate(column, '=MATCH(0,A1:A5,0)')).toBe('#N/A');
  });
});

describe('HLOOKUP compares numbers as numbers', () => {
  it('finds a number typed with a trailing zero', () => {
    expect(evaluate(row, '=HLOOKUP(2.5,A1:E2,2)')).toBe('tea');
    expect(evaluate(row, '=HLOOKUP(3.5,A1:E2,2)')).toBe('cake');
  });

  it('still matches text without regard to case', () => {
    expect(evaluate(row, '=HLOOKUP("ABC",A1:E2,2)')).toBe('text');
  });

  it('is #N/A when nothing matches', () => {
    expect(evaluate(row, '=HLOOKUP(4,A1:E2,2)')).toBe('#N/A');
  });
});

describe('VLOOKUP compares numbers as numbers', () => {
  it('finds a number typed with a trailing zero', () => {
    expect(evaluate(column, '=VLOOKUP(2.5,A1:B5,2)')).toBe('tea');
    expect(evaluate(column, '=VLOOKUP(3.5,A1:B5,2)')).toBe('cake');
  });

  it('matches a numeric text key to the same number', () => {
    expect(evaluate(column, '=VLOOKUP("2.50",A1:B5,2)')).toBe('tea');
  });

  it('still matches text without regard to case', () => {
    expect(evaluate(column, '=VLOOKUP("ABC",A1:B5,2)')).toBe('text');
  });

  it('does not match 0 to a blank cell', () => {
    expect(evaluate(column, '=VLOOKUP(0,A1:B5,2)')).toBe('#N/A');
  });
});

describe('the lookup value can come from a cell', () => {
  // A7 holds the key, typed as "3.50".
  const blankRows = [['', ''], ['', ''], ['', ''], ['', '']];
  const keyRow = [['3.50', '']];
  const columnGrid = [['2.50', 'tea'], ['3.50', 'cake'], ...blankRows, ...keyRow];
  const rowGrid = [['2.50', '3.50'], ['tea', 'cake'], ...blankRows, ...keyRow];

  it('MATCH, HLOOKUP and VLOOKUP find a key typed as "3.50"', () => {
    expect(evaluate(columnGrid, '=MATCH(A7,A1:A2,0)')).toBe(2);
    expect(evaluate(columnGrid, '=VLOOKUP(A7,A1:B2,2)')).toBe('cake');
    expect(evaluate(rowGrid, '=HLOOKUP(A7,A1:B2,2)')).toBe('cake');
  });
});
