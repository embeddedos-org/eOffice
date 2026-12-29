import { describe, it, expect } from 'vitest';
import { SpreadsheetModel } from '../spreadsheet-model';

/** The value `formula` shows in Z99 of the first sheet, with `cells` filled in. */
function calc(formula: string, cells: Record<string, string> = {}): string | number | undefined {
  const model = new SpreadsheetModel();
  const id = model.activeSheetId;
  for (const [ref, value] of Object.entries(cells)) {
    model.setCell(id, Number(ref.slice(1)) - 1, ref.charCodeAt(0) - 65, value);
  }
  model.setCell(id, 98, 25, formula);
  return model.getCell(id, 98, 25)?.computedValue;
}

describe('SpreadsheetModel - quotes inside text', () => {
  it.each([
    ['="say ""hi"""', 'say "hi"'],
    ['=LEN("5"" pipe")', 7],
    ['=CONCATENATE("5""",", steel")', '5", steel'],
    ['=SUBSTITUTE("5 in"," in","""")', '5"'],
    ['=IF("a""b"="a""b","same","other")', 'same'],
    ['=""', ''],
    ['="plain"', 'plain'],
    ['="it\'s"', "it's"],
  ])('%s', (formula, expected) => {
    expect(calc(formula)).toBe(expected);
  });
});
