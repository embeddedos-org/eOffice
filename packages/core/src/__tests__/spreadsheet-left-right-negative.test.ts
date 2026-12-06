/**
 * LEFT, RIGHT and MID must return #VALUE! for a negative character count,
 * matching Excel / Google Sheets behaviour.  Before the fix, LEFT("hello", -1)
 * silently returned "" and RIGHT("hello", -1) returned the entire string.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function formula(f: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, f);
  return model.getCell(id, 0, 0)?.computedValue;
}

describe('LEFT / RIGHT / MID with negative num_chars', () => {
  it('LEFT with negative count returns #VALUE!', () => {
    expect(formula('=LEFT("hello",-1)')).toBe('#VALUE!');
  });

  it('RIGHT with negative count returns #VALUE!', () => {
    expect(formula('=RIGHT("hello",-1)')).toBe('#VALUE!');
  });

  it('MID with negative count returns #VALUE!', () => {
    expect(formula('=MID("hello",2,-1)')).toBe('#VALUE!');
  });

  it('LEFT with NaN count returns #VALUE!', () => {
    expect(formula('=LEFT("hello","abc")')).toBe('#VALUE!');
  });

  it('LEFT with zero returns empty string', () => {
    expect(formula('=LEFT("hello",0)')).toBe('');
  });

  it('RIGHT with zero returns empty string', () => {
    expect(formula('=RIGHT("hello",0)')).toBe('');
  });

  it('LEFT with positive count still works', () => {
    expect(formula('=LEFT("hello",3)')).toBe('hel');
  });

  it('RIGHT with positive count still works', () => {
    expect(formula('=RIGHT("hello",3)')).toBe('llo');
  });

  // A referenced cell holding an error was coerced by Number() to NaN, so the
  // guard reported #VALUE! and the original cause was lost. Excel propagates
  // the error it was given.
  it('LEFT propagates an error from the count cell instead of flattening it', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, '=1/0');
    model.setCell(id, 1, 0, '=LEFT("abcdef",A1)');
    expect(model.getCell(id, 0, 0)?.computedValue).toBe('#ERROR!');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('#ERROR!');
  });

  it('RIGHT propagates an error from the count cell', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, '=1/0');
    model.setCell(id, 1, 0, '=RIGHT("abcdef",A1)');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('#ERROR!');
  });

  it('MID propagates an error from the count cell', () => {
    const model = new SpreadsheetModel();
    const id = model.activeSheetId;
    model.setCell(id, 0, 0, '=1/0');
    model.setCell(id, 1, 0, '=MID("abcdef",1,A1)');
    expect(model.getCell(id, 1, 0)?.computedValue).toBe('#ERROR!');
  });

  // Infinity is neither NaN nor negative, so it passed the guard and reached
  // substring(), returning text for an argument that is not a count.
  it('LEFT rejects a non-finite count', () => {
    expect(formula('=LEFT("abcdef",1e999)')).toBe('#VALUE!');
  });

  it('RIGHT rejects a non-finite count', () => {
    expect(formula('=RIGHT("abcdef",1e999)')).toBe('#VALUE!');
  });

  it('MID rejects a non-finite count', () => {
    expect(formula('=MID("abcdef",1,1e999)')).toBe('#VALUE!');
  });

  // A large but finite count is valid in Excel and must keep returning text.
  it('LEFT with a count beyond the string length returns the whole string', () => {
    expect(formula('=LEFT("abcdef",100)')).toBe('abcdef');
  });

  it('IFERROR still recognises errors after the helper was extracted', () => {
    expect(formula('=IFERROR(LEFT("abcdef",-1),"fallback")')).toBe('fallback');
    expect(formula('=IFERROR("#1 pick","fallback")')).toBe('#1 pick');
  });
});
