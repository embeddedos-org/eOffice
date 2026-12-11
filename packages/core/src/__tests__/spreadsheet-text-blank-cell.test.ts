/**
 * A blank cell is empty text in CONCATENATE, LEN, TRIM, UPPER and LOWER.
 *
 * Their arguments went through resolveValue, which reads an empty or missing
 * cell as 0 (what =A1+1 needs), so =CONCATENATE(A1," ",B1) with B1 blank gave
 * "Ada 0" and =LEN(B1) gave 1.
 */
import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

// A1 = "Ada", C1 = "Lovelace", B1 never set, B2 cleared, B3 = formula giving "",
// B4 = 0, B5 = "  x  y ". Sheet "Data": A1 = "d", B1 never set.
function build(): { model: SpreadsheetModel; id: string } {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  model.setCell(id, 0, 0, 'Ada');
  model.setCell(id, 0, 2, 'Lovelace');
  model.setCell(id, 1, 1, 'gone');
  model.setCell(id, 1, 1, ''); // Delete key in eSheets
  model.setCell(id, 2, 1, '=IF(1>0,"","x")');
  model.setCell(id, 3, 1, '0');
  model.setCell(id, 4, 1, '  x  y ');
  const data = model.addSheet('Data');
  model.setCell(data.id, 0, 0, 'd');
  return { model, id };
}

function formula(model: SpreadsheetModel, id: string, f: string): unknown {
  model.setCell(id, 9, 5, f); // F10
  return model.getCell(id, 9, 5)?.computedValue;
}

describe('blank cells in text functions', () => {
  it('CONCATENATE leaves a missing, cleared or empty-formula cell out', () => {
    const { model, id } = build();
    expect(formula(model, id, '=CONCATENATE(A1," ",B1,C1)')).toBe('Ada Lovelace');
    expect(formula(model, id, '=CONCATENATE(A1,B2,"!")')).toBe('Ada!');
    expect(formula(model, id, '=CONCATENATE(B3,C1)')).toBe('Lovelace');
    expect(formula(model, id, '=CONCATENATE(B1)')).toBe('');
  });

  it('CONCATENATE reads a blank cell on another sheet as empty text', () => {
    const { model, id } = build();
    expect(formula(model, id, '=CONCATENATE(Data!A1,Data!B1,"-")')).toBe('d-');
  });

  it('LEN of a blank cell is 0', () => {
    const { model, id } = build();
    expect(formula(model, id, '=LEN(B1)')).toBe(0);
    expect(formula(model, id, '=LEN(B2)')).toBe(0);
    expect(formula(model, id, '=LEN(B3)')).toBe(0);
  });

  it('TRIM, UPPER and LOWER of a blank cell are empty text', () => {
    const { model, id } = build();
    expect(formula(model, id, '=TRIM(B1)')).toBe('');
    expect(formula(model, id, '=UPPER(B2)')).toBe('');
    expect(formula(model, id, '=LOWER(B3)')).toBe('');
  });

  it('a cell holding 0 is still the text "0"', () => {
    const { model, id } = build();
    expect(formula(model, id, '=CONCATENATE(A1,B4)')).toBe('Ada0');
    expect(formula(model, id, '=LEN(B4)')).toBe(1);
    expect(formula(model, id, '=UPPER(B4)')).toBe('0');
  });

  it('cells with text, literals and numbers read as before', () => {
    const { model, id } = build();
    expect(formula(model, id, '=CONCATENATE("a",1,A1)')).toBe('a1Ada');
    expect(formula(model, id, '=LEN(A1)')).toBe(3);
    expect(formula(model, id, '=TRIM(B5)')).toBe('x y');
    expect(formula(model, id, '=UPPER(A1)')).toBe('ADA');
    expect(formula(model, id, '=LOWER(C1)')).toBe('lovelace');
    expect(formula(model, id, '=CONCATENATE(Nope!A1,"x")')).toBe('#REF!x');
  });

  it('arithmetic still reads a blank cell as 0', () => {
    const { model, id } = build();
    expect(formula(model, id, '=B1+1')).toBe(1);
  });
});

/**
 * A reference whose row or column index lands past Number.MAX_SAFE_INTEGER
 * cannot be stepped over: `r++` leaves r unchanged, so the loops in
 * rangeCells() and countRangeContent() never advance. parseCellRef refuses
 * such a reference, so every range path stops before those loops.
 *
 * Each test here has an explicit timeout, because the failure being guarded
 * against is a hang, not a wrong value: COUNTA of these references never
 * returned at all, and the text functions took about ten seconds to escape by
 * filling an array until it hit its 2^32 length limit and threw.
 */
describe('references past the safe-integer range', () => {
  const HUGE_ROW = 'A99999999999999999999';
  const JUST_PAST_2_53 = 'A9007199254740994';
  const HUGE_COL = 'AAAAAAAAAAAAAAAAAAAA1';

  it(
    'a text function reads an unaddressable reference as empty text',
    () => {
      const { model, id } = build();
      expect(formula(model, id, `=LEN(${HUGE_ROW})`)).toBe(0);
      expect(formula(model, id, `=LEN(${JUST_PAST_2_53})`)).toBe(0);
      expect(formula(model, id, `=LEN(${HUGE_COL})`)).toBe(0);
      expect(formula(model, id, `=CONCATENATE(A1,${HUGE_ROW},C1)`)).toBe('AdaLovelace');
      expect(formula(model, id, `=TRIM(${HUGE_ROW})`)).toBe('');
      expect(formula(model, id, `=UPPER(${HUGE_ROW})`)).toBe('');
      expect(formula(model, id, `=LOWER(${HUGE_ROW})`)).toBe('');
    },
    5000,
  );

  it(
    'COUNTA of an unaddressable reference is 0 instead of never returning',
    () => {
      const { model, id } = build();
      expect(formula(model, id, `=COUNTA(${HUGE_ROW})`)).toBe(0);
      expect(formula(model, id, `=COUNTA(${HUGE_COL})`)).toBe(0);
      expect(formula(model, id, `=COUNTA(${HUGE_ROW}:${HUGE_ROW})`)).toBe(0);
    },
    5000,
  );

  it(
    'references a sheet can actually hold are untouched',
    () => {
      const { model, id } = build();
      // 4000000000 is far larger than any real sheet but still a safe
      // integer, so it must keep working: the guard is about what cannot be
      // counted, not about what is merely big.
      expect(formula(model, id, '=LEN(A4000000000)')).toBe(0);
      expect(formula(model, id, '=COUNTA(A4000000000)')).toBe(0);
      expect(formula(model, id, '=LEN(A1)')).toBe(3);
      expect(formula(model, id, '=COUNTA(A1)')).toBe(1);
      expect(formula(model, id, '=COUNTA(A1:C1)')).toBe(2);
    },
    5000,
  );
});
