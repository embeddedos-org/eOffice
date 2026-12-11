# @eoffice/core

The document models behind eOffice: spreadsheets, presentations, drive, and the
rest. This file records behaviour that callers depend on and that is not obvious
from the type signatures.

## eSheets formulas

### `DATE(year, month, day)`

Returns a real calendar date formatted as `YYYY-MM-DD`. A month or day outside
its normal range **carries into the next field** rather than being printed as
given, which matches Excel and Google Sheets:

| Formula            | Result       | Why                                 |
|--------------------|--------------|-------------------------------------|
| `=DATE(2024,3,5)`  | `2024-03-05` | In range                            |
| `=DATE(2024,13,1)` | `2025-01-01` | Month 13 carries into the next year |
| `=DATE(2024,0,1)`  | `2023-12-01` | Month 0 is the month before January |
| `=DATE(2024,2,30)` | `2024-03-01` | February 2024 has 29 days           |
| `=DATE(2024,3,0)`  | `2024-02-29` | Day 0 is the day before the 1st     |

Other behaviour:

- A non-integer part is truncated towards zero: `=DATE(2024,1.9,5.7)` is
  `2024-01-05`.
- A year below 100 is kept as written: `=DATE(24,1,1)` is `24-01-01`, not 1924.
- A part that is not a number, or a date outside the range the engine can
  represent (roughly year 275760), returns `#VALUE!`.

Every row above has a matching assertion in
`src/__tests__/spreadsheet-date.test.ts`.

### `TEXT(value, format)`

Formats a number with one of four recognised format strings. `#,##0` has **no
decimal places, so the value is rounded to a whole number**, which matches
Excel and Google Sheets; a bare `toLocaleString()` would keep up to three
decimals and print `1,234.567`:

| Formula                      | Result    | Why                                   |
|------------------------------|-----------|---------------------------------------|
| `=TEXT(1234.567,"#,##0")`    | `1,235`   | Rounded to a whole number, grouped    |
| `=TEXT(1234.4,"#,##0")`      | `1,234`   | Below a half rounds down              |
| `=TEXT(1234.5,"#,##0")`      | `1,235`   | A half rounds away from zero          |
| `=TEXT(1235.5,"#,##0")`      | `1,236`   | A half rounds away from zero, not to even |
| `=TEXT(-9876.6,"#,##0")`     | `-9,877`  | A negative value rounds away from zero |
| `=TEXT(1234.567,"0.00")`     | `1234.57` | Two decimals, **not** grouped         |
| `=TEXT(0.125,"0%")`          | `13%`     | Percent, no decimals                  |
| `=TEXT(0.125,"0.00%")`       | `12.50%`  | Percent, two decimals                 |
| `=TEXT("hello","@")`         | `hello`   | An unrecognised format returns the value as text |

`#,##0` is the only format that is **locale-sensitive**: it is the only one
built with `toLocaleString()`, so both the grouping separator and the digits
follow the runtime's locale. Under `ar-EG`, `=TEXT(1235,"#,##0")` is
`١٬٢٣٥` and `=TEXT(0,"#,##0")` is `٠`. The `0.00`, `0%` and `0.00%` formats
are built with `toFixed()` and are always ASCII with a `.` separator. A test
that writes a `#,##0` result out as a literal therefore passes only on the
machine that wrote it.

Every row above has a matching assertion in
`src/__tests__/spreadsheet-text-thousands.test.ts`.

### `PROPER(text)`

Capitalises the first letter of **every run of letters** and lowercases the
rest, which matches Excel and Google Sheets. A word boundary is any character
that is not a letter — a hyphen, apostrophe or digit all start a new word:

| Formula                   | Result          | Why                                      |
|---------------------------|-----------------|------------------------------------------|
| `=PROPER("foo bar")`      | `Foo Bar`       | Space separates words                    |
| `=PROPER("hello-world")`  | `Hello-World`   | A hyphen starts a new word               |
| `=PROPER("it's a test")`  | `It'S A Test`   | An apostrophe starts a new word          |
| `=PROPER("abc123def")`    | `Abc123Def`     | A digit starts a new word                |
| `=PROPER("ALL CAPS")`     | `All Caps`      | Letters after the first are lowercased   |
| `=PROPER("niño caféine")`  | `Niño Caféine`   | An accented letter stays inside its word |
| `=PROPER("école normale")` | `École Normale` | A word may begin with a non-ASCII letter |

The letter test is Unicode-aware (`\p{L}`), not ASCII-only. An ASCII-only test
would treat an accented letter as a boundary and return `NiñO` or `CaféIne`.

Every row above has a matching assertion in
`src/__tests__/spreadsheet-proper-hyphen.test.ts`.
