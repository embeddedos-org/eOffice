/**
 * COUNTIF, SUMIF and AVERAGEIF criteria that start with "=" mean "equal to",
 * as "<>" means "not equal to". Before the fix the "=" stayed in the text
 * being compared, so "=apple" and "=5" matched nothing.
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

const fruit = {
  A1: 'apple', B1: '3',
  A2: 'pear', B2: '5',
  A3: 'Apple', B3: '4',
  A4: '5', B4: '10',
  A5: 'apricot', B5: '2',
};

describe('criteria with the "=" operator', () => {
  it('COUNTIF "=apple" counts cells equal to apple, ignoring case', () => {
    const get = sheet({ ...fruit, D1: '=COUNTIF(A1:A5,"=apple")' });
    expect(get('D1')).toBe(2);
  });

  it('COUNTIF "=5" counts a cell holding the number 5', () => {
    const get = sheet({ ...fruit, D1: '=COUNTIF(A1:A5,"=5")' });
    expect(get('D1')).toBe(1);
  });

  it('gives the same count as the criteria without "="', () => {
    const get = sheet({
      ...fruit,
      D1: '=COUNTIF(A1:A5,"=pear")',
      D2: '=COUNTIF(A1:A5,"pear")',
    });
    expect(get('D1')).toBe(1);
    expect(get('D1')).toBe(get('D2'));
  });

  it('SUMIF "=apple" adds the matching rows of the sum range', () => {
    const get = sheet({ ...fruit, D1: '=SUMIF(A1:A5,"=apple",B1:B5)' });
    expect(get('D1')).toBe(7);
  });

  it('AVERAGEIF "=apple" averages the matching rows', () => {
    const get = sheet({ ...fruit, D1: '=AVERAGEIF(A1:A5,"=apple",B1:B5)' });
    expect(get('D1')).toBe(3.5);
  });

  it('a criteria read from a cell works the same way', () => {
    // A typed "=pear" would be a formula, so build the text with one.
    const get = sheet({ ...fruit, C1: '=CONCATENATE("=","pear")', D1: '=COUNTIF(A1:A5,C1)' });
    expect(get('C1')).toBe('=pear');
    expect(get('D1')).toBe(1);
  });

  it('wildcards still apply after "="', () => {
    const get = sheet({ ...fruit, D1: '=COUNTIF(A1:A5,"=ap*")' });
    expect(get('D1')).toBe(3);
  });

  it('"=" followed by an operator is compared as text, not as that operator', () => {
    const get = sheet({ A1: '>5', A2: '7', A3: '9', D1: '=COUNTIF(A1:A3,"=>5")' });
    expect(get('D1')).toBe(1);
  });

  it('"=" with nothing after it matches no cell with content', () => {
    const get = sheet({ ...fruit, D1: '=COUNTIF(A1:A5,"=")' });
    expect(get('D1')).toBe(0);
  });

  it('existing operators are unchanged', () => {
    const get = sheet({
      ...fruit,
      D1: '=COUNTIF(B1:B5,">=4")',
      D2: '=COUNTIF(B1:B5,"<=4")',
      D3: '=COUNTIF(A1:A5,"<>apple")',
      D4: '=COUNTIF(B1:B5,">4")',
    });
    expect(get('D1')).toBe(3);
    expect(get('D2')).toBe(3);
    expect(get('D3')).toBe(3);
    expect(get('D4')).toBe(2);
  });
});
