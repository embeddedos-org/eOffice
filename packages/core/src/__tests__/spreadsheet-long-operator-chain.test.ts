/**
 * A formula with a very long chain of operators used to recurse once per
 * operator, and past about 8000 terms the stack overflowed and the cell showed
 * #ERROR!. The chain is now folded in a loop (#102). These tests cover long
 * chains and the precedence and associativity that the fold must keep.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function evaluate(formula: string): unknown {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, '4'); // A1
  model.setCell(id, 1, 1, '0'); // B2
  model.setCell(id, 9, 5, formula); // F10
  return model.getCell(id, 9, 5)?.computedValue;
}

const chain = (term: string, op: string, n: number) => Array(n).fill(term).join(op);

describe('long operator chains', () => {
  it('evaluates 20000 additions', () => {
    expect(evaluate('=' + chain('1', '+', 20000))).toBe(20000);
  });

  it('evaluates 20000 multiplications', () => {
    expect(evaluate('=' + chain('1', '*', 20000))).toBe(1);
  });

  it('evaluates a long mixed chain with the same answer as its parts', () => {
    // 20000 terms of 2*1 added: 40000
    expect(evaluate('=' + chain('2*1', '+', 20000))).toBe(40000);
    // 3-3-...-3 (20000 threes): 3 minus 19999 threes
    expect(evaluate('=' + chain('3', '-', 20000))).toBe(3 - 19999 * 3);
  });

  it('reports a zero divisor at the end of a long chain as #ERROR!', () => {
    expect(evaluate('=' + chain('1', '+', 20000) + '/B2')).toBe('#ERROR!');
  });
});

describe('precedence and associativity are unchanged', () => {
  it('multiplies before adding', () => {
    expect(evaluate('=2+3*4-6/2')).toBe(11);
    expect(evaluate('=2*3+4*5')).toBe(26);
  });

  it('subtracts and divides left to right', () => {
    expect(evaluate('=10-2-3')).toBe(5);
    expect(evaluate('=8/4/2')).toBe(1);
  });

  it('keeps unary signs with their operand', () => {
    expect(evaluate('=-5+1')).toBe(-4);
    expect(evaluate('=1--2')).toBe(3);
    expect(evaluate('=10/-(2+3)')).toBe(-2);
  });

  it('evaluates groups before the operators around them', () => {
    expect(evaluate('=(1+2)*(3+4)')).toBe(21);
    expect(evaluate('=2*(3+4)')).toBe(14);
  });

  it('returns #ERROR! for division by zero inside a chain', () => {
    expect(evaluate('=1+2/B2+3')).toBe('#ERROR!');
  });
});
