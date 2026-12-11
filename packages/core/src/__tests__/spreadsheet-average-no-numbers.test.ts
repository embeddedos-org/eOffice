/**
 * AVERAGE with no numbers to average is a division by zero.
 *
 * evalFunction returned 0 for AVERAGE (and its alias AVG) when the arguments
 * held no numbers: a range of blank cells, only text, or one cleared cell.
 * An average of nothing is not 0; other spreadsheets give #DIV/0!, and so
 * does AVERAGEIF in this model when nothing matches.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

// A1:A3 = 10, 20, 30. B1:B3 never set. C1 = "n/a", C2 = "none". D1 cleared.
// E1 = 0.
function build(): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, '10');
  model.setCell(id, 1, 0, '20');
  model.setCell(id, 2, 0, '30');
  model.setCell(id, 0, 2, 'n/a');
  model.setCell(id, 1, 2, 'none');
  model.setCell(id, 0, 3, '5');
  model.setCell(id, 0, 3, ''); // Delete key in eSheets
  model.setCell(id, 0, 4, '0');
  return { model, id };
}

function formula(model: SpreadsheetModel, id: string, f: string): unknown {
  model.setCell(id, 9, 5, f); // F10
  return model.getCell(id, 9, 5)?.computedValue;
}

describe('AVERAGE with no numbers', () => {
  it('is #DIV/0! for a range of blank cells', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(B1:B3)')).toBe('#DIV/0!');
    expect(formula(model, id, '=AVG(B1:B3)')).toBe('#DIV/0!');
  });

  it('is #DIV/0! for text only', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(C1:C2)')).toBe('#DIV/0!');
  });

  it('is #DIV/0! for a cleared or missing single cell', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(D1)')).toBe('#DIV/0!');
    expect(formula(model, id, '=AVERAGE(B1,D1)')).toBe('#DIV/0!');
  });

  it('can be caught with IFERROR', () => {
    const { model, id } = build();
    expect(formula(model, id, '=IFERROR(AVERAGE(B1:B3),"no data")')).toBe('no data');
  });

  it('matches AVERAGEIF when nothing matches', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGEIF(A1:A3,">100")')).toBe('#DIV/0!');
  });
});

describe('AVERAGE with numbers is unchanged', () => {
  it('averages the numbers and skips blanks and text', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(A1:A3)')).toBe(20);
    expect(formula(model, id, '=AVERAGE(A1:C3)')).toBe(20);
    expect(formula(model, id, '=AVG(A1,D1,A3)')).toBe(20);
  });

  it('counts a cell that holds 0', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(E1)')).toBe(0);
    expect(formula(model, id, '=AVERAGE(A1,E1)')).toBe(5);
  });

  it('leaves MIN and MAX of no numbers at 0', () => {
    const { model, id } = build();
    expect(formula(model, id, '=MIN(B1:B3)')).toBe(0);
    expect(formula(model, id, '=MAX(C1:C2)')).toBe(0);
  });
});

/**
 * An error returned by an aggregate is not carried through arithmetic or an
 * enclosing aggregate: evalSimpleExpression turns any error operand into
 * '#ERROR!', and SUM filters non-numbers out. That is a pre-existing,
 * separately tracked gap, not something this change introduces -- AVERAGEIF
 * has always returned '#DIV/0!' and has always composed this way.
 *
 * These assertions pin AVERAGE and AVERAGEIF together. The point of the change
 * is that the two agree about an empty result, so if propagation is ever fixed
 * it must be fixed for both: repairing one alone fails here.
 */
describe('AVERAGE composes exactly as AVERAGEIF already does', () => {
  it('arithmetic on either reports #ERROR!, not #DIV/0!', () => {
    const { model, id } = build();
    expect(formula(model, id, '=AVERAGE(B1:B3)+1')).toBe('#ERROR!');
    expect(formula(model, id, '=AVERAGEIF(A1:A3,">100")+1')).toBe('#ERROR!');
  });

  it('an enclosing SUM drops either error', () => {
    const { model, id } = build();
    expect(formula(model, id, '=SUM(AVERAGE(B1:B3))')).toBe(0);
    expect(formula(model, id, '=SUM(AVERAGEIF(A1:A3,">100"))')).toBe(0);
  });

  it('IFERROR directly around the call is the supported way to handle it', () => {
    const { model, id } = build();
    expect(formula(model, id, '=IFERROR(AVERAGE(B1:B3),"no data")')).toBe('no data');
    expect(formula(model, id, '=IFERROR(AVERAGEIF(A1:A3,">100"),"no match")')).toBe('no match');
  });
});
