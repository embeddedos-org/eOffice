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
});
