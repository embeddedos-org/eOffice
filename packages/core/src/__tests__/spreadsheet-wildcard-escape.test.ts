/**
 * COUNTIF / SUMIF wildcard criteria must treat regex metacharacters as
 * literal text.  Before the fix, a dot in the criteria matched any
 * character because it was passed straight into the RegExp.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function sheet(cells: Record<string, string>): (addr: string) => unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  const pos = (addr: string) => ({ col: addr.charCodeAt(0) - 65, row: Number(addr.slice(1)) - 1 });
  for (const [addr, value] of Object.entries(cells)) {
    const { row, col } = pos(addr);
    model.setCell(id, row, col, value);
  }
  return (addr: string) => {
    const { row, col } = pos(addr);
    return model.getCell(id, row, col)?.computedValue;
  };
}

describe('COUNTIF wildcard criteria escape regex metacharacters', () => {
  it('a dot in the criteria matches only a literal dot', () => {
    // "v2.0" should match "v2.0" but NOT "v2X0"
    const get = sheet({
      A1: 'v2.0',
      A2: 'v2X0',
      A3: 'v2.0',
      B1: '=COUNTIF(A1:A3,"v2.0")',
    });
    expect(get('B1')).toBe(2);
  });

  // The two assertions above and below use criteria with no * or ?, so
  // matchesCriteria takes its exact-equality branch and never builds a regex:
  // they pass even with the escaping deleted entirely (verified). These
  // wildcard variants are the ones that actually pin the escaping.
  it('a dot is literal in a criteria that does build a regex', () => {
    const get = sheet({
      A1: 'v2.0-beta',
      A2: 'v2X0-beta',
      A3: 'v2.0-rc',
      B1: '=COUNTIF(A1:A3,"v2.0*")',
    });
    expect(get('B1')).toBe(2);
  });

  it('parentheses in the criteria are literal', () => {
    const get = sheet({
      A1: 'foo(bar)',
      A2: 'fooXbarY',
      B1: '=COUNTIF(A1:A2,"foo(bar)")',
    });
    expect(get('B1')).toBe(1);
  });

  it('parentheses are literal in a criteria that does build a regex', () => {
    const get = sheet({
      A1: 'foo(bar)-1',
      A2: 'fooXbarY-1',
      B1: '=COUNTIF(A1:A2,"foo(bar)*")',
    });
    expect(get('B1')).toBe(1);
  });

  it('other metacharacters are literal in a regex criteria', () => {
    const get = sheet({
      A1: 'a+b',
      A2: 'aaa',
      A3: 'a+c',
      B1: '=COUNTIF(A1:A3,"a+*")',
    });
    // "a+" is literal, then * matches anything: a+b and a+c, not aaa
    expect(get('B1')).toBe(2);
  });

  // A cell can hold an embedded line break. The wildcards mean "any character"
  // and "any sequence" with no newline exception, so the regex needs dotAll;
  // without it `.` and `.*` stop dead at a line terminator.
  it('* matches across an embedded line break', () => {
    const get = sheet({
      A1: 'a\nb',
      A2: 'zzz',
      B1: '=COUNTIF(A1:A2,"a*")',
    });
    expect(get('B1')).toBe(1);
  });

  it('? matches an embedded line break', () => {
    const get = sheet({
      A1: 'a\nc',
      A2: 'xyz',
      B1: '=COUNTIF(A1:A2,"a?c")',
    });
    expect(get('B1')).toBe(1);
  });

  it('wildcard * still works alongside escaped metacharacters', () => {
    const get = sheet({
      A1: 'v2.0-beta',
      A2: 'v2X0-beta',
      A3: 'v2.1-rc',
      B1: '=COUNTIF(A1:A3,"v2.*")',
    });
    // "v2." is literal, then * matches anything: v2.0-beta and v2.1-rc
    expect(get('B1')).toBe(2);
  });
});
