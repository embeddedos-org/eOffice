/**
 * evalCondition must evaluate function calls and arithmetic on both sides
 * of a comparison operator. Before the fix, resolveValue was used instead
 * of evalSimpleExpression, so =IF(SUM(A1:A3)=12,...) compared the literal
 * string "SUM(A1:A3)" against 12 and always took the false branch.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function withData(): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, '3');  // A1
  model.setCell(id, 1, 0, '4');  // A2
  model.setCell(id, 2, 0, '5');  // A3
  return { model, id };
}

describe('function calls inside IF/AND/OR conditions', () => {
  it('IF with SUM equality', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(SUM(A1:A3)=12,"match","no match")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('match');
  });

  it('IF with SUM less-than', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(SUM(A1:A3)<20,"under","over")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('under');
  });

  it('IF with SUM greater-than (false branch)', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(SUM(A1:A3)>20,"big","small")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('small');
  });

  it('AND with function calls on both sides', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=AND(SUM(A1:A3)>10,SUM(A1:A3)<20)');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(1);
  });

  it('OR with function call that is false', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=OR(SUM(A1:A3)>100,SUM(A1:A3)=12)');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(1);
  });

  it('IF with arithmetic expression in condition', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(A1+A2>6,"yes","no")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('yes');
  });

  it('IF with MIN on the right side of the comparison', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(10>MIN(A1:A3),"above","below")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('above');
  });
});
