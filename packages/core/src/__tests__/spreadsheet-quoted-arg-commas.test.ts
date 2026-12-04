/**
 * A comma or parenthesis inside a quoted string argument is part of the
 * string, not an argument separator.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function formula(f: string, a1?: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  if (a1 !== undefined) model.setCell(id, 0, 0, a1); // A1
  model.setCell(id, 0, 1, f); // B1
  return model.getCell(id, 0, 1)?.computedValue;
}

describe('quoted string arguments', () => {
  it('keeps a comma inside a quoted argument', () => {
    expect(formula('=CONCATENATE("a, ","b")')).toBe('a, b');
    expect(formula('=SUBSTITUTE(A1,",",";")', 'x,y,z')).toBe('x;y;z');
    expect(formula('=FIND(",",A1)', 'ab,c')).toBe(3);
    expect(formula('=LEN("a,b")')).toBe(3);
    expect(formula("=UPPER('a,b')")).toBe('A,B');
  });

  it('keeps a comma inside a quoted IF branch', () => {
    expect(formula('=IF(A1>0,"yes, sir","no")', '5')).toBe('yes, sir');
    expect(formula('=IF(A1>0,"yes","no, sir")', '-5')).toBe('no, sir');
  });

  it('keeps a parenthesis inside a quoted argument', () => {
    expect(formula('=SUBSTITUTE(A1,"(","[")', 'f(x)')).toBe('f[x)');
    expect(formula('=SUBSTITUTE(A1,")",",")', 'f(x)')).toBe('f(x,');
  });

  it('still splits plain arguments', () => {
    expect(formula('=CONCATENATE("a","b","c")')).toBe('abc');
    expect(formula('=SUBSTITUTE(A1,"x","y")', 'axbx')).toBe('ayby');
    expect(formula('=MID("hello",2,3)')).toBe('ell');
    expect(formula('=LEN("")')).toBe(0);
  });
});
