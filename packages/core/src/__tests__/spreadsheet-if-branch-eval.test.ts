/**
 * IF and IFERROR must evaluate function calls and arithmetic in their
 * result branches. Before the fix, resolveValue was used instead of
 * evalExpression, so =IF(true, SUM(A1:A2), 0) returned the literal
 * string "SUM(A1:A2)" instead of computing the sum.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

function withData(): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, '10'); // A1
  model.setCell(id, 1, 0, '20'); // A2
  model.setCell(id, 2, 0, '0');  // A3
  return { model, id };
}

describe('IF branch evaluation', () => {
  it('true branch with SUM', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(A1>5,SUM(A1:A2),0)');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(30);
  });

  it('false branch with arithmetic', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(A1<5,0,A1*A2)');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(200);
  });

  it('true branch with nested IF', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(A1>5,IF(A2>10,"deep","shallow"),"none")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('deep');
  });

  it('branch with MIN function', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IF(A1>5,MIN(A1:A2),0)');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(10);
  });
});

describe('IFERROR argument evaluation', () => {
  it('detects division-by-zero from arithmetic', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IFERROR(A1/A3,"div error")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe('div error');
  });

  it('passes through a valid computed value', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IFERROR(SUM(A1:A2),"error")');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(30);
  });

  it('evaluates fallback branch when error occurs', () => {
    const { model, id } = withData();
    model.setCell(id, 3, 0, '=IFERROR(A1/A3,SUM(A1:A2))');
    expect(model.getCell(id, 3, 0)?.computedValue).toBe(30);
  });
});
