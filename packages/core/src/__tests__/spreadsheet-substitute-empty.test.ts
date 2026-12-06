/**
 * SUBSTITUTE(text, old_text, new_text) with an empty old_text returns the
 * text unchanged, as in other spreadsheet programs.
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

describe('SUBSTITUTE', () => {
  it('returns the text unchanged when old_text is empty', () => {
    expect(formula('=SUBSTITUTE("abc","","-")')).toBe('abc');
    expect(formula('=SUBSTITUTE(A1,"","x")', 'hello')).toBe('hello');
    expect(formula("=SUBSTITUTE('abc','','-')")).toBe('abc');
  });

  it('keeps an empty text empty', () => {
    expect(formula('=SUBSTITUTE("","","x")')).toBe('');
  });

  it('still replaces every match of a non-empty old_text', () => {
    expect(formula('=SUBSTITUTE("banana","a","o")')).toBe('bonono');
    expect(formula('=SUBSTITUTE(A1,"x","")', 'axbxc')).toBe('abc');
    expect(formula('=SUBSTITUTE("abc","z","y")')).toBe('abc');
  });
});
