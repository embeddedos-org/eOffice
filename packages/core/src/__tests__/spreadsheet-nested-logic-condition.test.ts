/**
 * IF/AND/OR/NOT conditions that are not a comparison. evalCondition used to
 * split a condition at the first comparison operator anywhere in its text,
 * even one inside a nested call, so IF(AND(A1>0,A2>0),...) compared the text
 * "AND(A1" with "0,A2>0)" and always took the true branch. A condition with
 * no operator at all (TRUE, 1, a cell reference) was always false.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function sheet(a1: string, a2: string): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, a1); // A1
  model.setCell(id, 1, 0, a2); // A2
  return { model, id };
}

function calc(model: SpreadsheetModel, id: string, formula: string): string | number | undefined {
  model.setCell(id, 5, 5, formula);
  return model.getCell(id, 5, 5)?.computedValue;
}

describe('logical functions as an IF condition', () => {
  it('IF(AND(...)) takes the false branch when one test fails', () => {
    const { model, id } = sheet('-1', '5');
    expect(calc(model, id, '=IF(AND(A1>0,A2>0),"both","no")')).toBe('no');
    expect(calc(model, id, '=IF(AND(A1<0,A2>0),"both","no")')).toBe('both');
    expect(calc(model, id, '=IF(AND(A1<0,A2<0),"both","no")')).toBe('no');
  });

  it('IF(OR(...)) takes the false branch when every test fails', () => {
    const { model, id } = sheet('-1', '5');
    expect(calc(model, id, '=IF(OR(A1>0,A2>10),"any","none")')).toBe('none');
    expect(calc(model, id, '=IF(OR(A1>0,A2>1),"any","none")')).toBe('any');
  });

  it('IF(NOT(...)) negates its test', () => {
    const { model, id } = sheet('-1', '5');
    expect(calc(model, id, '=IF(NOT(A2>0),"neg","pos")')).toBe('pos');
    expect(calc(model, id, '=IF(NOT(A1>0),"neg","pos")')).toBe('neg');
  });

  it('nested logical functions inside AND and OR', () => {
    const { model, id } = sheet('-1', '5');
    expect(calc(model, id, '=AND(A2>0,OR(A1>0,A2>10))')).toBe(0);
    expect(calc(model, id, '=AND(A2>0,OR(A1>0,A2>1))')).toBe(1);
    expect(calc(model, id, '=OR(A1>0,NOT(A2>0))')).toBe(0);
  });
});

describe('a condition without a comparison', () => {
  it('TRUE and FALSE', () => {
    const { model, id } = sheet('1', '0');
    expect(calc(model, id, '=IF(TRUE,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(FALSE,"y","n")')).toBe('n');
    expect(calc(model, id, '=AND(A1>0,TRUE)')).toBe(1);
  });

  it('a number is true unless it is 0', () => {
    const { model, id } = sheet('5', '0');
    expect(calc(model, id, '=IF(1,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(-2.5,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(0,"y","n")')).toBe('n');
    expect(calc(model, id, '=IF(A1,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(A2,"y","n")')).toBe('n');
    expect(calc(model, id, '=IF(B9,"y","n")')).toBe('n'); // unset cell
  });

  it('other text is not true', () => {
    const { model, id } = sheet('hello', '');
    expect(calc(model, id, '=IF(A1,"y","n")')).toBe('n');
  });
});

describe('comparisons that already worked', () => {
  it('top-level operators, function calls on either side and text', () => {
    const { model, id } = sheet('3', '4');
    expect(calc(model, id, '=IF(A1>=3,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(A1<>A2,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(SUM(A1:A2)=7,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(MAX(A1,A2)>MIN(A1,A2),"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(A1+A2>6,"y","n")')).toBe('y');
  });
});

describe('a condition in brackets', () => {
  it('a bracketed comparison is the comparison', () => {
    const { model, id } = sheet('5', '-1');
    expect(calc(model, id, '=IF((A1>0),"y","n")')).toBe('y');
    expect(calc(model, id, '=IF((A2>0),"y","n")')).toBe('n');
    expect(calc(model, id, '=IF(((A1>0)),"y","n")')).toBe('y');
    expect(calc(model, id, '=IF(( (A2>0) ),"y","n")')).toBe('n');
  });

  it('bracketed comparisons inside AND, OR and NOT', () => {
    const { model, id } = sheet('5', '-1');
    expect(calc(model, id, '=AND((A1>0),A2<0)')).toBe(1);
    expect(calc(model, id, '=AND((A1>0),(A2>0))')).toBe(0);
    expect(calc(model, id, '=OR((A1<0),(A2<0))')).toBe(1);
    expect(calc(model, id, '=NOT((A1>0))')).toBe(0);
    expect(calc(model, id, '=NOT((A2>0))')).toBe(1);
  });

  it('a group followed by a top-level operator is still a comparison', () => {
    const { model, id } = sheet('5', '-1');
    expect(calc(model, id, '=IF((A1+1)>2,"y","n")')).toBe('y');
    expect(calc(model, id, '=IF((A2+1)>2,"y","n")')).toBe('n');
    expect(calc(model, id, '=IF((A1)>(A2),"y","n")')).toBe('y');
  });
});

describe('quoted text in a condition', () => {
  it('an operator or parenthesis inside quoted text is not the comparison', () => {
    const { model, id } = sheet('a>b', '(');
    expect(calc(model, id, '=IF(A1="a>b","y","n")')).toBe('y');
    expect(calc(model, id, '=IF(A2="(","y","n")')).toBe('y');
  });
});
