import type { Cell, Sheet, CellFormat } from './types';
import { generateId } from './utils';

/** A range argument resolved to the block of cells it covers. */
interface ResolvedRange {
  kind: 'range';
  sheet: Sheet;
  start: { row: number; col: number };
  end: { row: number; col: number };
}

/** How a range argument resolves. See rangeTarget. */
type RangeTarget =
  | ResolvedRange
  | { kind: 'ref-error' }
  | { kind: 'empty' }
  | { kind: 'value' };

export class SpreadsheetModel {
  public sheets: Sheet[];
  public activeSheetId: string;

  constructor() {
    const defaultSheet = this.createSheet('Sheet 1');
    this.sheets = [defaultSheet];
    this.activeSheetId = defaultSheet.id;
  }

  // ── Sheet management ──────────────────────────────────────────────

  private createSheet(name: string): Sheet {
    return {
      id: generateId(),
      name,
      cells: {},
      columnWidths: {},
      rowHeights: {},
    };
  }

  addSheet(name: string): Sheet {
    const sheet = this.createSheet(name);
    this.sheets.push(sheet);
    // A formula on another sheet may already name this one (=Data!A1 typed
    // before Data was added) and show #REF!; recompute it now, not at the
    // next edit.
    this.recalculate();
    return sheet;
  }

  removeSheet(id: string): boolean {
    if (this.sheets.length <= 1) return false;
    const index = this.sheets.findIndex((s) => s.id === id);
    if (index === -1) return false;
    this.sheets.splice(index, 1);
    if (this.activeSheetId === id) {
      this.activeSheetId = this.sheets[0].id;
    }
    // Formulas that read the removed sheet must show #REF! now, not keep
    // the values they had until some other cell is edited.
    this.recalculate();
    return true;
  }

  renameSheet(id: string, name: string): boolean {
    const sheet = this.getSheet(id);
    if (!sheet) return false;
    sheet.name = name;
    return true;
  }

  getSheet(id: string): Sheet | undefined {
    return this.sheets.find((s) => s.id === id);
  }

  getActiveSheet(): Sheet {
    return this.sheets.find((s) => s.id === this.activeSheetId)!;
  }

  // ── Cell operations ───────────────────────────────────────────────

  setCell(sheetId: string, row: number, col: number, value: string): void {
    const sheet = this.getSheet(sheetId);
    if (!sheet) return;

    const key = this.cellKey(row, col);
    const existing = sheet.cells[key];

    if (value.startsWith('=')) {
      sheet.cells[key] = {
        value,
        formula: value,
        computedValue: undefined,
        format: existing?.format,
      };
    } else {
      sheet.cells[key] = {
        value,
        formula: undefined,
        computedValue: undefined,
        format: existing?.format,
      };
    }

    this.recalculate();
  }

  getCell(sheetId: string, row: number, col: number): Cell | undefined {
    const sheet = this.getSheet(sheetId);
    if (!sheet) return undefined;
    return sheet.cells[this.cellKey(row, col)];
  }

  clearCell(sheetId: string, row: number, col: number): void {
    const sheet = this.getSheet(sheetId);
    if (!sheet) return;
    delete sheet.cells[this.cellKey(row, col)];
    this.recalculate();
  }

  clearRange(
    sheetId: string,
    startRow: number,
    startCol: number,
    endRow: number,
    endCol: number,
  ): void {
    const sheet = this.getSheet(sheetId);
    if (!sheet) return;

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        delete sheet.cells[this.cellKey(r, c)];
      }
    }
    this.recalculate();
  }

  setCellFormat(
    sheetId: string,
    row: number,
    col: number,
    format: CellFormat,
  ): void {
    const sheet = this.getSheet(sheetId);
    if (!sheet) return;

    const key = this.cellKey(row, col);
    const cell = sheet.cells[key];
    if (cell) {
      cell.format = { ...cell.format, ...format };
    } else {
      sheet.cells[key] = { value: '', format };
    }
  }

  // ── Formula engine ────────────────────────────────────────────────

  private recalculate(): void {
    const formulaCells: {
      sheetId: string;
      key: string;
      cell: Cell;
    }[] = [];

    for (const sheet of this.sheets) {
      for (const [key, cell] of Object.entries(sheet.cells)) {
        if (cell.formula) {
          formulaCells.push({ sheetId: sheet.id, key, cell });
        }
      }
    }

    if (formulaCells.length === 0) return;

    const adjacency = new Map<string, string[]>();
    const cellLookup = new Map<
      string,
      { sheetId: string; key: string; cell: Cell }
    >();

    // Only a formula cell can be a node in this graph: a dependency on a plain
    // value cell is a leaf and never needs expanding. Indexing the formula
    // cells by sheet lets a range dependency enumerate the handful of formula
    // cells inside it instead of every coordinate it spans, so =SUM(A1:ZZ99999)
    // costs the number of formulas in the workbook, not the area of the range.
    const formulaIndex = new Map<string, { row: number; col: number; key: string }[]>();
    for (const entry of formulaCells) {
      const parsed = entry.key.split(':');
      const row = Number(parsed[0]);
      const col = Number(parsed[1]);
      const list = formulaIndex.get(entry.sheetId);
      const item = { row, col, key: entry.key };
      if (list) list.push(item);
      else formulaIndex.set(entry.sheetId, [item]);
    }

    for (const entry of formulaCells) {
      const nodeId = `${entry.sheetId}:${entry.key}`;
      cellLookup.set(nodeId, entry);
      const deps = this.extractDependencies(entry.cell.formula!, entry.sheetId, formulaIndex);
      adjacency.set(nodeId, deps);
    }

    const visited = new Set<string>();
    const recStack = new Set<string>();
    const sorted: string[] = [];
    const circular = new Set<string>();

    // Iterative depth-first search. The recursive version cost one stack frame
    // per link, so a long dependency chain (A1 <- A2 <- A3 <- ...) overflowed
    // the call stack and threw out of recalculate(), which setCell and
    // fromJSON both call. An explicit stack keeps the depth on the heap.
    const dfs = (root: string): void => {
      // `pending` is the dependency index this frame has still to look at.
      const stack: { node: string; pending: number }[] = [];
      visited.add(root);
      recStack.add(root);
      stack.push({ node: root, pending: 0 });

      while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        const neighbors = adjacency.get(frame.node) || [];

        if (frame.pending >= neighbors.length) {
          // Every dependency handled: this node can be emitted.
          recStack.delete(frame.node);
          sorted.push(frame.node);
          stack.pop();
          continue;
        }

        const dep = neighbors[frame.pending];
        frame.pending += 1;

        if (recStack.has(dep)) {
          // A back edge: every node still open is part of the cycle, which is
          // what the recursive version marked as it unwound.
          circular.add(dep);
          for (const open of stack) circular.add(open.node);
          continue;
        }
        if (visited.has(dep)) continue;

        visited.add(dep);
        recStack.add(dep);
        stack.push({ node: dep, pending: 0 });
      }
    };

    for (const nodeId of adjacency.keys()) {
      if (!visited.has(nodeId)) {
        dfs(nodeId);
      }
    }

    for (const nodeId of circular) {
      const circEntry = cellLookup.get(nodeId);
      if (circEntry) {
        circEntry.cell.computedValue = '#CIRCULAR!';
      }
    }
    for (const nodeId of sorted) {
      const entry = cellLookup.get(nodeId);
      if (!entry) continue;

      if (circular.has(nodeId)) {
        entry.cell.computedValue = '#CIRCULAR!';
      } else {
        entry.cell.computedValue = this.evaluateFormula(
          entry.cell.formula!,
          entry.sheetId,
        );
      }
    }
  }

  /**
   * Formula cells the formula depends on, as `sheetId:row:col` node ids.
   *
   * `formulaIndex` lists the formula cells of each sheet. A range dependency
   * contributes only the formula cells that fall inside it, because a plain
   * value cell is a leaf in the dependency graph and expanding it changes
   * nothing. Without that, =SUM(A1:ZZ999999) enumerated every coordinate the
   * range spans — hundreds of millions of strings — before recalculate() threw
   * any of them away.
   */
  private extractDependencies(
    formula: string,
    sheetId: string,
    formulaIndex: Map<string, { row: number; col: number; key: string }[]>,
  ): string[] {
    const deps: string[] = [];
    const expr = formula.startsWith('=') ? formula.slice(1) : formula;

    const pushRange = (
      targetId: string,
      start: { row: number; col: number },
      end: { row: number; col: number },
    ): void => {
      const minRow = Math.min(start.row, end.row);
      const maxRow = Math.max(start.row, end.row);
      const minCol = Math.min(start.col, end.col);
      const maxCol = Math.max(start.col, end.col);
      for (const cell of formulaIndex.get(targetId) ?? []) {
        if (cell.row < minRow || cell.row > maxRow) continue;
        if (cell.col < minCol || cell.col > maxCol) continue;
        deps.push(`${targetId}:${cell.key}`);
      }
    };

    const crossSheetRange = /(\w+)!([A-Z]+\d+):([A-Z]+\d+)/gi;
    let match: RegExpExecArray | null;
    match = crossSheetRange.exec(expr);
    while (match !== null) {
      const targetSheet = this.sheets.find((s) => s.name === match![1]);
      if (targetSheet) {
        const start = this.parseCellRef(match[2]);
        const end = this.parseCellRef(match[3]);
        if (start && end) pushRange(targetSheet.id, start, end);
      }
      match = crossSheetRange.exec(expr);
    }

    const crossSheetRef = /(\w+)!([A-Z]+\d+)(?!:)/gi;
    match = crossSheetRef.exec(expr);
    while (match !== null) {
      const targetSheet = this.sheets.find((s) => s.name === match![1]);
      if (targetSheet) {
        const ref = this.parseCellRef(match[2]);
        if (ref) {
          deps.push(`${targetSheet.id}:${this.cellKey(ref.row, ref.col)}`);
        }
      }
      match = crossSheetRef.exec(expr);
    }

    const rangePattern = /(?<!\w!)([A-Z]+\d+):([A-Z]+\d+)/gi;
    match = rangePattern.exec(expr);
    while (match !== null) {
      const start = this.parseCellRef(match[1]);
      const end = this.parseCellRef(match[2]);
      if (start && end) pushRange(sheetId, start, end);
      match = rangePattern.exec(expr);
    }

    const singleRef = /(?<!\w!)(?<![A-Z])([A-Z]+\d+)(?!:)(?!\d)/gi;
    match = singleRef.exec(expr);
    while (match !== null) {
      const ref = this.parseCellRef(match[1]);
      if (ref) {
        deps.push(`${sheetId}:${this.cellKey(ref.row, ref.col)}`);
      }
      match = singleRef.exec(expr);
    }

    return deps;
  }

  private evaluateFormula(formula: string, sheetId: string): string | number {
    try {
      const expr = formula.startsWith('=') ? formula.slice(1).trim() : formula.trim();
      return this.evalExpression(expr, sheetId);
    } catch {
      return '#ERROR!';
    }
  }

  private evalExpression(expr: string, sheetId: string): string | number {
    // (.*) not (.+): a zero-argument call such as NOW() is still a call.
    const funcMatch = expr.match(/^([A-Z]+)\((.*)\)$/i);
    // Only a single call if the "(" after the name closes at the very end;
    // =SUM(A1:A2)+SUM(B1:B2) also starts with a name and ends with ")".
    if (funcMatch && this.closingParenIndex(expr, funcMatch[1].length) === expr.length - 1) {
      const funcName = funcMatch[1].toUpperCase();
      const argsStr = funcMatch[2];
      return this.evalFunction(funcName, argsStr, sheetId);
    }

    const ifMatch = expr.match(/^IF\((.+)\)$/i);
    if (ifMatch && this.closingParenIndex(expr, 2) === expr.length - 1) {
      return this.evalFunction('IF', ifMatch[1], sheetId);
    }

    return this.evalSimpleExpression(expr, sheetId);
  }

  private evalFunction(
    name: string,
    argsStr: string,
    sheetId: string,
  ): string | number {
    switch (name) {
      case 'SUM': {
        const values = this.resolveRangeOrArgs(argsStr, sheetId);
        return values.reduce<number>((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
      }
      case 'AVG':
      case 'AVERAGE': {
        const values = this.resolveRangeOrArgs(argsStr, sheetId);
        const nums = values.filter((v): v is number => typeof v === 'number');
        // No numbers to average: a division by zero, as AVERAGEIF reports it.
        if (nums.length === 0) return '#DIV/0!';
        return nums.reduce((sum, v) => sum + v, 0) / nums.length;
      }
      case 'COUNT': {
        const values = this.resolveRangeOrArgs(argsStr, sheetId);
        return values.filter((v) => typeof v === 'number').length;
      }
      case 'MIN': {
        const values = this.resolveRangeOrArgs(argsStr, sheetId);
        const nums = values.filter((v): v is number => typeof v === 'number');
        if (nums.length === 0) return 0;
        return Math.min(...nums);
      }
      case 'MAX': {
        const values = this.resolveRangeOrArgs(argsStr, sheetId);
        const nums = values.filter((v): v is number => typeof v === 'number');
        if (nums.length === 0) return 0;
        return Math.max(...nums);
      }
      case 'IF': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const condition = this.evalCondition(parts[0].trim(), sheetId);
        const trueBranch = parts[1].trim();
        const falseBranch = parts[2].trim();
        const branch = condition ? trueBranch : falseBranch;
        return this.evalExpression(branch, sheetId);
      }
      case 'CONCATENATE': {
        const parts = this.splitTopLevelCommas(argsStr);
        return parts
          .map((p) => this.resolveText(p.trim(), sheetId))
          .join('');
      }
      case 'VLOOKUP': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const searchVal = this.resolveValue(parts[0].trim(), sheetId);
        const rangeMatch = parts[1].trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
        if (!rangeMatch) return '#ERROR!';
        const colIndex = this.lookupIndex(this.resolveValue(parts[2].trim(), sheetId));
        if (colIndex === null) return '#VALUE!';

        const start = this.parseCellRef(rangeMatch[1]);
        const end = this.parseCellRef(rangeMatch[2]);
        if (!start || !end) return '#ERROR!';

        const sheet = this.getSheet(sheetId);
        if (!sheet) return '#REF!';

        const nearRow = this.asksApproximate(parts[3], sheetId)
          ? this.approximateIndex(searchVal, end.row - start.row + 1, (i) => sheet.cells[this.cellKey(start.row + i, start.col)])
          : null;
        for (let r = start.row; r <= end.row; r++) {
          if (nearRow !== null && r !== start.row + nearRow) continue;
          const cell = sheet.cells[this.cellKey(r, start.col)];
          const cellVal = cell ? (cell.computedValue !== undefined ? cell.computedValue : cell.value) : '';
          if (nearRow !== null || this.lookupEquals(searchVal, cellVal)) {
            const targetCol = start.col + colIndex - 1;
            if (targetCol > end.col) return '#REF!';
            const targetCell = sheet.cells[this.cellKey(r, targetCol)];
            if (!targetCell) return '';
            const v = targetCell.computedValue !== undefined ? targetCell.computedValue : targetCell.value;
            const n = Number(v);
            return isNaN(n) ? String(v) : n;
          }
        }
        return '#N/A';
      }
      case 'HLOOKUP': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const searchVal = this.resolveValue(parts[0].trim(), sheetId);
        const rangeMatch = parts[1].trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
        if (!rangeMatch) return '#ERROR!';
        const rowIndex = this.lookupIndex(this.resolveValue(parts[2].trim(), sheetId));
        if (rowIndex === null) return '#VALUE!';

        const start = this.parseCellRef(rangeMatch[1]);
        const end = this.parseCellRef(rangeMatch[2]);
        if (!start || !end) return '#ERROR!';

        const sheet = this.getSheet(sheetId);
        if (!sheet) return '#REF!';

        const nearCol = this.asksApproximate(parts[3], sheetId)
          ? this.approximateIndex(searchVal, end.col - start.col + 1, (i) => sheet.cells[this.cellKey(start.row, start.col + i)])
          : null;
        for (let c = start.col; c <= end.col; c++) {
          if (nearCol !== null && c !== start.col + nearCol) continue;
          const cell = sheet.cells[this.cellKey(start.row, c)];
          const cellVal = cell ? (cell.computedValue !== undefined ? cell.computedValue : cell.value) : '';
          if (nearCol !== null || this.lookupEquals(searchVal, cellVal)) {
            const targetRow = start.row + rowIndex - 1;
            if (targetRow > end.row) return '#REF!';
            const targetCell = sheet.cells[this.cellKey(targetRow, c)];
            if (!targetCell) return '';
            const v = targetCell.computedValue !== undefined ? targetCell.computedValue : targetCell.value;
            const n = Number(v);
            return isNaN(n) ? String(v) : n;
          }
        }
        return '#N/A';
      }
      case 'INDEX': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const rangeMatch = parts[0].trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
        if (!rangeMatch) return '#ERROR!';
        const rowIdx = this.lookupIndex(this.resolveValue(parts[1].trim(), sheetId));
        const colIdx = this.lookupIndex(this.resolveValue(parts[2].trim(), sheetId));
        if (rowIdx === null || colIdx === null) return '#VALUE!';

        const start = this.parseCellRef(rangeMatch[1]);
        const end = this.parseCellRef(rangeMatch[2]);
        if (!start || !end) return '#ERROR!';

        const sheet = this.getSheet(sheetId);
        if (!sheet) return '#REF!';
        const targetRow = start.row + rowIdx - 1;
        const targetCol = start.col + colIdx - 1;
        if (targetRow > end.row || targetCol > end.col) return '#REF!';
        const cell = sheet.cells[this.cellKey(targetRow, targetCol)];
        if (!cell) return '';
        const v = cell.computedValue !== undefined ? cell.computedValue : cell.value;
        const n = Number(v);
        return isNaN(n) ? String(v) : n;
      }
      case 'MATCH': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const searchVal = this.resolveValue(parts[0].trim(), sheetId);
        const rangeMatch = parts[1].trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
        if (!rangeMatch) return '#ERROR!';

        const start = this.parseCellRef(rangeMatch[1]);
        const end = this.parseCellRef(rangeMatch[2]);
        if (!start || !end) return '#ERROR!';

        const sheet = this.getSheet(sheetId);
        if (!sheet) return '#REF!';

        const isColumn = start.col === end.col;
        const limit = isColumn ? end.row - start.row + 1 : end.col - start.col + 1;

        const matchType = parts.length > 2 ? Number(this.resolveValue(parts[2].trim(), sheetId)) : 0;
        if (matchType === 1 || matchType === -1) {
          const near = this.approximateIndex(
            searchVal,
            limit,
            (i) => sheet.cells[isColumn ? this.cellKey(start.row + i, start.col) : this.cellKey(start.row, start.col + i)],
            matchType,
          );
          return near === -1 ? '#N/A' : near + 1;
        }

        for (let i = 0; i < limit; i++) {
          const r = isColumn ? start.row + i : start.row;
          const c = isColumn ? start.col : start.col + i;
          const cell = sheet.cells[this.cellKey(r, c)];
          const cellVal = cell ? (cell.computedValue !== undefined ? cell.computedValue : cell.value) : '';
          if (this.lookupEquals(searchVal, cellVal)) {
            return i + 1;
          }
        }
        return '#N/A';
      }
      case 'SUMIF': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const rangeValues = this.rangeSlots(parts[0], sheetId);
        const criteria = this.resolveValue(parts[1].trim(), sheetId);
        const sumRange = parts.length > 2 ? this.rangeSlots(parts[2], sheetId) : rangeValues;

        let total = 0;
        for (let i = 0; i < rangeValues.length; i++) {
          const key = rangeValues[i];
          if (key !== null && this.matchesCriteria(key, criteria)) {
            const val = i < sumRange.length ? sumRange[i] : null;
            if (val === null) continue;
            total += typeof val === 'number' ? val : (isNaN(Number(val)) ? 0 : Number(val));
          }
        }
        return total;
      }
      case 'COUNTIF': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const rangeValues = this.resolveRangeOrArgs(parts[0].trim(), sheetId);
        const criteria = this.resolveValue(parts[1].trim(), sheetId);
        let count = 0;
        for (const val of rangeValues) {
          if (this.matchesCriteria(val, criteria)) count++;
        }
        return count;
      }
      case 'AVERAGEIF': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const rangeValues = this.rangeSlots(parts[0], sheetId);
        const criteria = this.resolveValue(parts[1].trim(), sheetId);
        const avgRange = parts.length > 2 ? this.rangeSlots(parts[2], sheetId) : rangeValues;

        let total = 0;
        let count = 0;
        for (let i = 0; i < rangeValues.length; i++) {
          const key = rangeValues[i];
          if (key !== null && this.matchesCriteria(key, criteria)) {
            const val = i < avgRange.length ? avgRange[i] : null;
            if (val === null) continue;
            const num = typeof val === 'number' ? val : Number(val);
            if (!isNaN(num)) { total += num; count++; }
          }
        }
        return count > 0 ? total / count : '#DIV/0!';
      }
      case 'LEFT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const text = String(this.resolveValue(parts[0].trim(), sheetId));
        const rawCount = parts.length > 1 ? this.resolveValue(parts[1].trim(), sheetId) : 1;
        const countError = this.charCountError(rawCount);
        if (countError !== null) return countError;
        return text.substring(0, Number(rawCount));
      }
      case 'RIGHT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const text = String(this.resolveValue(parts[0].trim(), sheetId));
        const rawCount = parts.length > 1 ? this.resolveValue(parts[1].trim(), sheetId) : 1;
        const countError = this.charCountError(rawCount);
        if (countError !== null) return countError;
        return text.substring(text.length - Number(rawCount));
      }
      case 'MID': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const text = String(this.resolveValue(parts[0].trim(), sheetId));
        const startPos = Number(this.resolveValue(parts[1].trim(), sheetId));
        const rawCount = this.resolveValue(parts[2].trim(), sheetId);
        const countError = this.charCountError(rawCount);
        if (countError !== null) return countError;
        const numChars = Number(rawCount);
        return text.substring(startPos - 1, startPos - 1 + numChars);
      }
      case 'LEN': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        return this.resolveText(parts[0].trim(), sheetId).length;
      }
      case 'TRIM': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        return this.resolveText(parts[0].trim(), sheetId).trim().replace(/\s+/g, ' ');
      }
      case 'UPPER': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        return this.resolveText(parts[0].trim(), sheetId).toUpperCase();
      }
      case 'LOWER': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        return this.resolveText(parts[0].trim(), sheetId).toLowerCase();
      }
      case 'PROPER': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const text = String(this.resolveValue(parts[0].trim(), sheetId));
        // \p{L} (Unicode letter) rather than [a-zA-Z]: an ASCII-only class splits
        // "nino"-style words at their accented letter, so PROPER("nino") with a tilde
        // would return "NinO". The /u flag is required for \p{...} to be a property escape.
        return text.replace(/\p{L}+/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      }
      case 'NOW': return Date.now();
      case 'TODAY': {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      }
      case 'DATE': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const y = Number(this.resolveValue(parts[0].trim(), sheetId));
        const m = Number(this.resolveValue(parts[1].trim(), sheetId));
        const d = Number(this.resolveValue(parts[2].trim(), sheetId));
        if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return '#VALUE!';
        // A month or day outside its range carries into the next field, so
        // DATE(2024,13,1) is 2025-01-01 and DATE(2024,2,30) is 2024-03-01.
        // setUTCFullYear keeps years 0-99 as given (Date.UTC maps them to 19xx).
        const date = new Date(0);
        date.setUTCFullYear(Math.trunc(y), Math.trunc(m) - 1, Math.trunc(d));
        // Past the range a JavaScript Date can hold (about 275760 years).
        if (Number.isNaN(date.getTime())) return '#VALUE!';
        const month = String(date.getUTCMonth() + 1).padStart(2, '0');
        const day = String(date.getUTCDate()).padStart(2, '0');
        return `${date.getUTCFullYear()}-${month}-${day}`;
      }
      case 'ROUND': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        const digits = parts.length > 1 ? Number(this.resolveValue(parts[1].trim(), sheetId)) : 0;
        if (isNaN(num)) return '#ERROR!';
        return this.roundTo(num, digits, 'round');
      }
      case 'ROUNDUP': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        const digits = parts.length > 1 ? Number(this.resolveValue(parts[1].trim(), sheetId)) : 0;
        if (isNaN(num)) return '#ERROR!';
        return this.roundTo(num, digits, 'up');
      }
      case 'ROUNDDOWN': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        const digits = parts.length > 1 ? Number(this.resolveValue(parts[1].trim(), sheetId)) : 0;
        if (isNaN(num)) return '#ERROR!';
        return this.roundTo(num, digits, 'down');
      }
      case 'ABS': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        if (isNaN(num)) return '#ERROR!';
        return Math.abs(num);
      }
      case 'SQRT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        if (isNaN(num) || num < 0) return '#ERROR!';
        return Math.sqrt(num);
      }
      case 'POWER':
      case 'POW': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const base = Number(this.resolveValue(parts[0].trim(), sheetId));
        const exp = Number(this.resolveValue(parts[1].trim(), sheetId));
        if (isNaN(base) || isNaN(exp)) return '#ERROR!';
        return Math.pow(base, exp);
      }
      case 'MOD': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        const divisor = Number(this.resolveValue(parts[1].trim(), sheetId));
        if (isNaN(num) || isNaN(divisor) || divisor === 0) return '#ERROR!';
        // A spreadsheet MOD takes the sign of the divisor (MOD(-3, 2) is 1);
        // JavaScript's % takes the sign of the dividend (-3 % 2 is -1).
        const rem = num % divisor;
        return rem !== 0 && (rem < 0) !== (divisor < 0) ? rem + divisor : rem;
      }
      case 'INT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const num = Number(this.resolveValue(parts[0].trim(), sheetId));
        if (isNaN(num)) return '#ERROR!';
        return Math.floor(num);
      }
      case 'COUNTA': {
        // Count what is not empty. A 0 is a value; an empty cell is not.
        // Single-cell references go through rangeSlots too, because
        // resolveValue reads an empty cell as 0.
        // A cell holding a formula counts even when the formula returns '',
        // which rangeSlots reports as an empty slot: a formula cell is not
        // the same as a missing, deleted or formatted-only cell.
        let count = 0;
        for (const part of this.splitTopLevelCommas(argsStr)) {
          const arg = part.trim();
          const single = arg.match(/^(?:\w+!)?([A-Z]+\d+)$/i);
          const rangeArg = single ? `${arg}:${single[1]}` : arg;
          // One pass, counting as it goes: a count needs no array of slots,
          // and building two full-length ones for a large range (the values
          // and a parallel "is it a formula" flag) only to filter them was
          // what made a big sparse range expensive.
          count += this.countRangeContent(rangeArg, sheetId);
        }
        return count;
      }
      case 'COUNTBLANK': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        const rangeMatch = parts[0].trim().match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
        if (!rangeMatch) return '#ERROR!';
        const start = this.parseCellRef(rangeMatch[1]);
        const end = this.parseCellRef(rangeMatch[2]);
        if (!start || !end) return '#ERROR!';
        const sheet = this.getSheet(sheetId);
        if (!sheet) return '#REF!';
        let blankCount = 0;
        for (let r = start.row; r <= end.row; r++) {
          for (let c = start.col; c <= end.col; c++) {
            const cell = sheet.cells[this.cellKey(r, c)];
            // A formula cell's value is its formula text, so look at what it
            // shows: a formula that returns empty text is blank.
            const shown = cell ? (cell.formula ? cell.computedValue : cell.value) : '';
            if (shown === '' || shown === undefined) blankCount++;
          }
        }
        return blankCount;
      }
      case 'SUBSTITUTE': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 3) return '#ERROR!';
        const text = String(this.resolveValue(parts[0].trim(), sheetId));
        const oldText = String(this.resolveValue(parts[1].trim(), sheetId));
        const newText = String(this.resolveValue(parts[2].trim(), sheetId));
        // An empty old_text matches nothing; split('') would put newText
        // between every character.
        if (oldText === '') return text;
        return text.split(oldText).join(newText);
      }
      case 'FIND':
      case 'SEARCH': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const findText = String(this.resolveValue(parts[0].trim(), sheetId));
        const withinText = String(this.resolveValue(parts[1].trim(), sheetId));
        const startNum = parts.length > 2 ? Number(this.resolveValue(parts[2].trim(), sheetId)) - 1 : 0;
        // Number('abc') is NaN, and NaN < 0 is false, so a nonnumeric start_num
        // would reach indexOf, which coerces it to 0 and reports a match.
        // Infinity is rejected here too rather than left to indexOf's -1.
        if (!Number.isFinite(startNum) || startNum < 0) return '#VALUE!';
        const pos = name === 'FIND'
          ? withinText.indexOf(findText, startNum)
          : withinText.toLowerCase().indexOf(findText.toLowerCase(), startNum);
        return pos >= 0 ? pos + 1 : '#VALUE!';
      }
      case 'TEXT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const val = this.resolveValue(parts[0].trim(), sheetId);
        const format = String(this.resolveValue(parts[1].trim(), sheetId));
        if (format === '0.00') return Number(val).toFixed(2);
        if (format === '0%') return (Number(val) * 100).toFixed(0) + '%';
        if (format === '0.00%') return (Number(val) * 100).toFixed(2) + '%';
        // No decimal places in the format: round to a whole number. A bare
        // toLocaleString() keeps up to three decimals (1234.567 -> "1,234.567").
        if (format === '#,##0') return Number(val).toLocaleString(undefined, { maximumFractionDigits: 0 });
        return String(val);
      }
      case 'IFERROR': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 2) return '#ERROR!';
        const val = this.evalExpression(parts[0].trim(), sheetId);
        if (this.isErrorValue(val)) {
          return this.evalExpression(parts[1].trim(), sheetId);
        }
        return val;
      }
      case 'AND': {
        const parts = this.splitTopLevelCommas(argsStr);
        for (const p of parts) {
          if (!this.evalCondition(p.trim(), sheetId)) return 0;
        }
        return 1;
      }
      case 'OR': {
        const parts = this.splitTopLevelCommas(argsStr);
        for (const p of parts) {
          if (this.evalCondition(p.trim(), sheetId)) return 1;
        }
        return 0;
      }
      case 'NOT': {
        const parts = this.splitTopLevelCommas(argsStr);
        if (parts.length < 1) return '#ERROR!';
        return this.evalCondition(parts[0].trim(), sheetId) ? 0 : 1;
      }
      default:
        return '#ERROR!';
    }
  }

  /**
   * ROUND, ROUNDUP and ROUNDDOWN. The magnitude is rounded and the sign put
   * back, so ROUND takes a half away from zero, ROUNDUP goes away from zero
   * and ROUNDDOWN toward zero for negative numbers too. The shift by
   * `digits` is done on the decimal exponent rather than by multiplying by
   * 10^digits, which is inexact (0.07 * 100 is 7.000000000000001).
   */
  private roundTo(num: number, digits: number, mode: 'round' | 'up' | 'down'): number {
    if (!Number.isFinite(digits)) return NaN;
    if (!isFinite(num) || num === 0) return num;
    const places = Math.trunc(digits);
    const shift = (n: number, by: number): number => {
      if (n === 0) return 0;
      const [mantissa, exponent] = n.toExponential().split('e');
      const shiftedExponent = Number(exponent) + by;
      // Keep even very large finite digit counts out of exponent strings.
      if (shiftedExponent > 308) return Infinity;
      if (shiftedExponent < -324) return 0;
      return Number(`${mantissa}e${shiftedExponent}`);
    };
    const magnitude = shift(Math.abs(num), places);
    // Scaling overflow cannot change a value at the requested precision.
    if (!Number.isFinite(magnitude)) return num;
    // A nonzero value must still round away from zero after underflow.
    const rounded =
      mode === 'up'
        ? Math.max(1, Math.ceil(magnitude))
        : mode === 'down'
          ? Math.floor(magnitude)
          : Math.round(magnitude);
    return Math.sign(num) * shift(rounded, -places);
  }

  /**
   * True for the error values this model writes, so a caller can hand an
   * error straight back instead of coercing it. Text that merely starts with
   * "#" ("#1 pick", "#hashtag") is an ordinary value, not an error.
   */
  private isErrorValue(value: unknown): value is string {
    return (
      typeof value === 'string' &&
      /^#(?:ERROR!|REF!|N\/A|VALUE!|DIV\/0!|CIRCULAR!)$/.test(value)
    );
  }

  /**
   * Validates a character-count argument for LEFT, RIGHT and MID.
   *
   * Returns the error to report, or null when the count is usable. An error
   * passed in from a referenced cell is returned unchanged rather than
   * flattened to #VALUE!, so the original cause survives. Non-finite counts
   * are rejected: Infinity is not NaN and is not negative, so it reached
   * substring() and produced text for an argument that is not a count.
   */
  private charCountError(resolved: string | number): string | null {
    if (this.isErrorValue(resolved)) return resolved;
    const n = Number(resolved);
    if (!Number.isFinite(n) || n < 0) return '#VALUE!';
    return null;
  }

  /**
   * A 1-based row/column index for VLOOKUP, HLOOKUP and INDEX, truncated like
   * spreadsheets do (2.9 -> 2). Returns null for a value that is not a number
   * or is below 1, so the caller reports #VALUE! instead of reading a cell
   * outside the range.
   */
  private lookupIndex(value: string | number): number | null {
    const n = typeof value === 'number' ? value : value.trim() === '' ? NaN : Number(value);
    if (!Number.isFinite(n)) return null;
    const idx = Math.trunc(n);
    return idx >= 1 ? idx : null;
  }

  /** Whether the fourth argument of VLOOKUP or HLOOKUP is TRUE or a nonzero number. */
  private asksApproximate(arg: string | undefined, sheetId: string): boolean {
    return arg !== undefined && this.evalCondition(arg, sheetId);
  }

  /**
   * Position of the approximate match in a sorted list, or -1. For ascending
   * keys (order 1) it is the last key not above the lookup value; for
   * descending keys (order -1) the last key not below it. Only keys of the
   * same type as the lookup value are compared, so a text heading above
   * numbers is passed over.
   */
  private approximateIndex(
    searchVal: string | number,
    length: number,
    cellAt: (index: number) => Cell | undefined,
    order: 1 | -1 = 1,
  ): number {
    let found = -1;
    for (let i = 0; i < length; i++) {
      const cell = cellAt(i);
      const raw = cell ? (cell.computedValue !== undefined ? cell.computedValue : cell.value) : '';
      if (raw === '') continue;
      const key = isNaN(Number(raw)) ? String(raw).toLowerCase() : Number(raw);
      const wanted = typeof searchVal === 'number' ? searchVal : searchVal.toLowerCase();
      if (typeof key !== typeof wanted) continue;
      if (order === 1 ? key > wanted : key < wanted) break;
      found = i;
    }
    return found;
  }

  /**
   * Whether a VLOOKUP, HLOOKUP or MATCH lookup value equals a cell's value.
   * Numbers compare as numbers, so 2.5 finds a cell typed as "2.50" and a
   * formula that gives 2.5. Other values compare as text without regard to
   * case. A blank cell is empty text, not the number 0.
   */
  private lookupEquals(searchVal: unknown, cellVal: unknown): boolean {
    const key = (v: unknown): string | number => {
      if (typeof v === 'number') return v;
      const text = String(v);
      const n = text.trim() === '' ? NaN : Number(text);
      return Number.isNaN(n) ? text.toLowerCase() : n;
    };
    return key(searchVal) === key(cellVal);
  }

  private matchesCriteria(value: string | number, criteria: string | number): boolean {
    const strCriteria = String(criteria);
    const strValue = String(value);

    if (strCriteria.startsWith('>') && !strCriteria.startsWith('>=')) {
      return Number(value) > Number(strCriteria.slice(1));
    }
    if (strCriteria.startsWith('>=')) {
      return Number(value) >= Number(strCriteria.slice(2));
    }
    if (strCriteria.startsWith('<') && !strCriteria.startsWith('<=') && !strCriteria.startsWith('<>')) {
      return Number(value) < Number(strCriteria.slice(1));
    }
    if (strCriteria.startsWith('<=')) {
      return Number(value) <= Number(strCriteria.slice(2));
    }
    if (strCriteria.startsWith('<>') || strCriteria.startsWith('!=')) {
      return strValue.toLowerCase() !== strCriteria.slice(2).toLowerCase();
    }
    // "=x" is the equals operator, the counterpart of "<>x": "=apple" matches
    // a cell holding apple and "=5" a cell holding 5. Without this the "=" was
    // part of the text compared below, so nothing matched. What follows the
    // "=" is matched like criteria with no operator, wildcards included; text
    // that itself starts with an operator ("=>5") is compared as it is.
    if (strCriteria.startsWith('=')) {
      const operand = strCriteria.slice(1);
      if (/^[<>=!]/.test(operand)) return strValue.toLowerCase() === operand.toLowerCase();
      return this.matchesCriteria(value, operand);
    }
    if (strCriteria.includes('*') || strCriteria.includes('?')) {
      const escaped = strCriteria.replace(/([.+^${}()|[\]\\])/g, '\\$1');
      // dotAll ('s'): a cell can hold an embedded line break, and the spreadsheet
      // wildcards mean "any character" / "any sequence" with no newline exception.
      // Without it `.` and `.*` stop at a line terminator, so =COUNTIF(A1:A2,"a*")
      // would skip a cell containing "a\nb". Escaping above is unaffected: a literal
      // dot in the criteria is already \. by this point.
      const regex = new RegExp('^' + escaped.replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'is');
      return regex.test(strValue);
    }
    return strValue.toLowerCase() === strCriteria.toLowerCase();
  }

  /**
   * The cells of one range argument in row-major order, with a null slot
   * for each empty cell (no cell, or a cell whose value is ''). SUMIF and AVERAGEIF pair two ranges by position,
   * so an empty cell must keep its slot instead of being left out (as
   * expandRange does). An argument that is not a range is resolved as a
   * single value.
   */
  private rangeSlots(arg: string, sheetId: string): (string | number | null)[] {
    const target = this.rangeTarget(arg, sheetId);
    if (target.kind === 'value') return [this.resolveValue(arg.trim(), sheetId)];
    if (target.kind === 'ref-error') return ['#REF!'];
    if (target.kind === 'empty') return [];

    const slots: (string | number | null)[] = [];
    for (const cell of this.rangeCells(target)) {
      const v = cell ? (cell.computedValue !== undefined ? cell.computedValue : cell.value) : '';
      if (v === '') {
        // No cell, or one whose content was deleted or only formatted.
        slots.push(null);
        continue;
      }
      const num = Number(v);
      slots.push(isNaN(num) ? String(v) : num);
    }
    return slots;
  }

  /**
   * How many slots of a range hold content, for COUNTA.
   *
   * A cell holding a formula counts even when the formula returns '', which a
   * value on its own cannot express: '' is also what a missing, deleted or
   * formatted-only cell reads as. Counted in a single walk, so nothing
   * proportional to the size of the range is held in memory.
   */
  private countRangeContent(arg: string, sheetId: string): number {
    const target = this.rangeTarget(arg, sheetId);
    if (target.kind === 'empty') return 0;
    if (target.kind === 'ref-error') return 1; // '#REF!' is itself content.
    if (target.kind === 'value') {
      const v = this.resolveValue(arg.trim(), sheetId);
      return v !== null && v !== '' ? 1 : 0;
    }

    let count = 0;
    for (let r = target.start.row; r <= target.end.row; r++) {
      for (let c = target.start.col; c <= target.end.col; c++) {
        const cell = target.sheet.cells[this.cellKey(r, c)];
        if (!cell) continue;
        if (cell.formula) {
          count += 1;
          continue;
        }
        const v = cell.computedValue !== undefined ? cell.computedValue : cell.value;
        if (v !== '' && v !== null && v !== undefined) count += 1;
      }
    }
    return count;
  }

  /**
   * How a range argument resolves: the block of cells it covers, a '#REF!'
   * for an unknown sheet name, 'empty' for a range whose refs do not parse,
   * or 'value' when the argument is not a range at all.
   */
  private rangeTarget(arg: string, sheetId: string): RangeTarget {
    const trimmed = arg.trim();
    let targetId = sheetId;
    let startRef: string;
    let endRef: string;
    const crossSheetRange = trimmed.match(/^(\w+)!([A-Z]+\d+):([A-Z]+\d+)$/i);
    const rangeMatch = trimmed.match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
    if (crossSheetRange) {
      const targetSheet = this.sheets.find((s) => s.name === crossSheetRange[1]);
      if (!targetSheet) return { kind: 'ref-error' };
      targetId = targetSheet.id;
      startRef = crossSheetRange[2];
      endRef = crossSheetRange[3];
    } else if (rangeMatch) {
      startRef = rangeMatch[1];
      endRef = rangeMatch[2];
    } else {
      return { kind: 'value' };
    }

    const start = this.parseCellRef(startRef);
    const end = this.parseCellRef(endRef);
    const sheet = this.getSheet(targetId);
    if (!start || !end || !sheet) return { kind: 'empty' };
    return { kind: 'range', sheet, start, end };
  }

  /** The cells a resolved range covers, row-major, undefined where unset. */
  private rangeCells(target: ResolvedRange): (Cell | undefined)[] {
    const cells: (Cell | undefined)[] = [];
    for (let r = target.start.row; r <= target.end.row; r++) {
      for (let c = target.start.col; c <= target.end.col; c++) {
        cells.push(target.sheet.cells[this.cellKey(r, c)]);
      }
    }
    return cells;
  }

  /**
   * Split function arguments at the commas outside parentheses and outside
   * "..." or '...' strings, so =SUBSTITUTE(A1,",",";") gets three arguments.
   */
  private splitTopLevelCommas(str: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote = '';
    let current = '';
    for (const ch of str) {
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '(') {
        depth++;
      } else if (ch === ')') {
        depth--;
      }
      if (ch === ',' && depth === 0 && !quote) {
        parts.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    parts.push(current);
    return parts;
  }

  private resolveRangeOrArgs(
    argsStr: string,
    sheetId: string,
  ): (string | number)[] {
    const parts = this.splitTopLevelCommas(argsStr);
    const values: (string | number)[] = [];

    for (const part of parts) {
      // Read a single cell (A1, Sheet2!A1) as the one-cell range A1:A1, so a
      // blank cell is left out as it is in a longer range. resolveValue would
      // turn it into 0, which COUNT, AVERAGE, MIN and MAX then counted.
      const single = part.trim().match(/^(?:\w+!)?([A-Z]+\d+)$/i);
      const trimmed = single ? `${part.trim()}:${single[1]}` : part.trim();

      const crossSheetRange = trimmed.match(/^(\w+)!([A-Z]+\d+):([A-Z]+\d+)$/i);
      if (crossSheetRange) {
        const targetSheet = this.sheets.find((s) => s.name === crossSheetRange[1]);
        if (!targetSheet) {
          values.push('#REF!' as string);
          continue;
        }
        values.push(
          ...this.expandRange(crossSheetRange[2], crossSheetRange[3], targetSheet.id),
        );
        continue;
      }

      const rangeMatch = trimmed.match(/^([A-Z]+\d+):([A-Z]+\d+)$/i);
      if (rangeMatch) {
        values.push(...this.expandRange(rangeMatch[1], rangeMatch[2], sheetId));
        continue;
      }

      // Not a range: evaluate it as an expression, so a nested call or a
      // grouped sum is a value rather than text. MAX(SUM(A1:A2),5) used to
      // hand MAX the literal "SUM(A1:A2)", which it then discarded.
      // evalSimpleExpression ends at resolveValue, so plain text is unchanged.
      values.push(this.evalSimpleExpression(trimmed, sheetId));
    }

    return values;
  }

  private expandRange(
    startRef: string,
    endRef: string,
    sheetId: string,
  ): (string | number)[] {
    const start = this.parseCellRef(startRef);
    const end = this.parseCellRef(endRef);
    if (!start || !end) return [];

    const sheet = this.getSheet(sheetId);
    if (!sheet) return [];

    const values: (string | number)[] = [];
    for (let r = start.row; r <= end.row; r++) {
      for (let c = start.col; c <= end.col; c++) {
        const cell = sheet.cells[this.cellKey(r, c)];
        if (cell) {
          const v =
            cell.computedValue !== undefined ? cell.computedValue : cell.value;
          // A cell with no content (deleted, or only formatted) or a
          // formula that returned "" is blank: Number('') would be 0.
          if (v === '') continue;
          const num = Number(v);
          values.push(isNaN(num) ? String(v) : num);
        }
      }
    }
    return values;
  }

  /**
   * An argument read as text. resolveValue reads an empty or missing cell as
   * 0, which arithmetic needs (=A1+1), but a blank cell is empty text, not
   * the text "0". A single cell (A1, Sheet2!A1) is read as the one-cell range
   * A1:A1, as resolveRangeOrArgs does, so a blank one comes back as ''.
   */
  private resolveText(token: string, sheetId: string): string {
    const single = token.match(/^(?:\w+!)?([A-Z]+\d+)$/i);
    if (single) {
      // rangeSlots gives one slot for a readable cell, null when that cell
      // holds nothing, and no slots at all when the reference cannot be
      // addressed (an index parseCellRef refuses). Both of the latter are
      // empty text: =LEN(A99999999999999999999) is 0, not the 1 that
      // String(resolveValue(...)) gives by reading it as the number 0.
      const slots = this.rangeSlots(`${token}:${single[1]}`, sheetId);
      if (slots.length === 0 || slots[0] === null) return '';
    }
    return String(this.resolveValue(token, sheetId));
  }

  private resolveValue(token: string, sheetId: string): string | number {
    if (
      (token.startsWith('"') && token.endsWith('"')) ||
      (token.startsWith("'") && token.endsWith("'"))
    ) {
      return token.slice(1, -1);
    }

    const num = Number(token);
    if (!isNaN(num) && token.length > 0) return num;

    const crossRef = token.match(/^(\w+)!([A-Z]+\d+)$/i);
    if (crossRef) {
      const targetSheet = this.sheets.find((s) => s.name === crossRef[1]);
      if (!targetSheet) return '#REF!';
      const ref = this.parseCellRef(crossRef[2]);
      if (!ref) return '#REF!';
      const cell = targetSheet.cells[this.cellKey(ref.row, ref.col)];
      if (!cell) return 0;
      const v =
        cell.computedValue !== undefined ? cell.computedValue : cell.value;
      const n = Number(v);
      return isNaN(n) ? String(v) : n;
    }

    const ref = this.parseCellRef(token);
    if (ref) {
      const sheet = this.getSheet(sheetId);
      if (!sheet) return '#REF!';
      const cell = sheet.cells[this.cellKey(ref.row, ref.col)];
      if (!cell) return 0;
      const v =
        cell.computedValue !== undefined ? cell.computedValue : cell.value;
      const n = Number(v);
      return isNaN(n) ? String(v) : n;
    }

    return token;
  }

  private evalCondition(condition: string, sheetId: string): boolean {
    // A condition in brackets, e.g. (A1>0) in IF((A1>0),...): the operator
    // is inside the group, so the scan below would not see it. Evaluate the
    // inside as the condition; ((A1>0)) unwraps one level at a time.
    const trimmed = condition.trim();
    if (trimmed.startsWith('(') && this.closingParenIndex(trimmed, 0) === trimmed.length - 1) {
      const inner = trimmed.slice(1, -1);
      if (inner.trim()) return this.evalCondition(inner, sheetId);
    }

    const operators = ['>=', '<=', '!=', '<>', '>', '<', '='] as const;

    for (const op of operators) {
      // Only an operator outside parentheses and quotes compares the two
      // sides. In IF(AND(A1>0,B1>0),...) the ">" belongs to AND's own
      // arguments; splitting there compared the text "AND(A1" with
      // "0,B1>0)", which is always true.
      const idx = this.topLevelIndexOf(condition, op);
      if (idx !== -1) {
        const left = this.evalSimpleExpression(
          condition.slice(0, idx).trim(),
          sheetId,
        );
        const right = this.evalSimpleExpression(
          condition.slice(idx + op.length).trim(),
          sheetId,
        );
        const ln = typeof left === 'number' ? left : Number(left);
        const rn = typeof right === 'number' ? right : Number(right);
        // Text on either side would be NaN as a number, so compare as
        // case-insensitive text instead, like other spreadsheets do.
        const asText = isNaN(ln) || isNaN(rn);
        const l = asText ? String(left).toLowerCase() : ln;
        const r = asText ? String(right).toLowerCase() : rn;

        switch (op) {
          case '>':
            return l > r;
          case '<':
            return l < r;
          case '>=':
            return l >= r;
          case '<=':
            return l <= r;
          case '!=':
          case '<>':
            return l !== r;
          case '=':
            return l === r;
        }
      }
    }
    // No comparison: the condition is a value, e.g. AND(...), NOT(...),
    // TRUE, a number or a cell reference. Like other spreadsheets, a
    // nonzero number and TRUE are true; 0, FALSE, a blank and other text
    // are false.
    const value = this.evalSimpleExpression(condition, sheetId);
    if (typeof value === 'number') return value !== 0;
    return value.trim().toUpperCase() === 'TRUE';
  }

  /**
   * Index of the first `op` in `expr` that is outside parentheses and
   * outside "..." or '...' strings, or -1.
   */
  private topLevelIndexOf(expr: string, op: string): number {
    let depth = 0;
    let quote = '';
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '(') {
        depth++;
      } else if (ch === ')') {
        depth--;
      } else if (depth === 0 && expr.startsWith(op, i)) {
        return i;
      }
    }
    return -1;
  }

  private evalSimpleExpression(expr: string, sheetId: string): string | number {
    const trimmed = expr.trim();

    const ref = this.parseCellRef(trimmed);
    if (ref) {
      return this.resolveValue(trimmed, sheetId);
    }

    const num = Number(trimmed);
    if (!isNaN(num) && trimmed.length > 0) return num;

    // A whole function call used as an operand, e.g. SUM(A1:A2) in SUM(A1:A2)*2
    // or NOW() in NOW()+1. Same test as the single-call branch in
    // evalExpression, and evalFunction is called directly, so this never hands
    // the text back to evalExpression. Anything that test rejects (a line
    // terminator inside the parentheses, which "." does not match) is left to
    // the code below, as before.
    const call = trimmed.match(/^([A-Z]+)\((.*)\)$/i);
    if (call && this.closingParenIndex(trimmed, call[1].length) === trimmed.length - 1) {
      return this.evalFunction(call[1].toUpperCase(), call[2], sheetId);
    }

    // A grouping parenthesis around the whole operand, e.g. (3+4) in 2*(3+4).
    // The operator scans below only split at depth 0, so a group always
    // arrives here whole; evaluating its inside is what gives "(" its
    // precedence. Checked after the call branch so SUM(...) is still a call,
    // and only when "(" closes at the very end, so (1+2)*(3+4) is left to the
    // scans below instead of being read as one group.
    if (trimmed.startsWith('(') && this.closingParenIndex(trimmed, 0) === trimmed.length - 1) {
      const inner = trimmed.slice(1, -1);
      // "()" has nothing to evaluate; fall through and treat it as text.
      if (inner.trim()) return this.evalSimpleExpression(inner, sheetId);
    }

    // Addition/subtraction (lowest precedence — split here first)
    // Find the rightmost + or - that isn't inside a leading position
    // or inside a function call's parentheses or a quoted string
    let depth = 0;
    let quote = '';
    for (let i = trimmed.length - 1; i > 0; i--) {
      const ch = trimmed[i];
      if (quote) {
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ')') depth++;
      else if (ch === '(') depth--;
      if (depth === 0 && (ch === '+' || ch === '-')) {
        const left = trimmed.slice(0, i);
        const right = trimmed.slice(i + 1);
        // A sign straight after another operator or "(" is a unary sign on the
        // operand to its right, not a split point: the "-" in 10/-(2+3) and in
        // 1--2 belongs to what follows it.
        if (left.trim() && right.trim() && !/[+\-*/(]$/.test(left.trim())) {
          const l = this.evalSimpleExpression(left, sheetId);
          const r = this.evalSimpleExpression(right, sheetId);
          const ln = typeof l === 'number' ? l : Number(l);
          const rn = typeof r === 'number' ? r : Number(r);
          if (isNaN(ln) || isNaN(rn)) return '#ERROR!';
          return ch === '+' ? ln + rn : ln - rn;
        }
      }
    }

    // Multiplication/division (higher precedence)
    depth = 0;
    quote = '';
    for (let i = trimmed.length - 1; i > 0; i--) {
      const ch = trimmed[i];
      if (quote) {
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ')') depth++;
      else if (ch === '(') depth--;
      if (depth === 0 && (ch === '*' || ch === '/')) {
        const left = trimmed.slice(0, i);
        const right = trimmed.slice(i + 1);
        if (left.trim() && right.trim() && !/[+\-*/(]$/.test(left.trim())) {
          const l = this.evalSimpleExpression(left, sheetId);
          const r = this.evalSimpleExpression(right, sheetId);
          const ln = typeof l === 'number' ? l : Number(l);
          const rn = typeof r === 'number' ? r : Number(r);
          if (isNaN(ln) || isNaN(rn)) return '#ERROR!';
          if (ch === '/' && rn === 0) return '#ERROR!';
          return ch === '*' ? ln * rn : ln / rn;
        }
      }
    }

    // A unary sign on a whole operand, e.g. -(2+3) or -SUM(A1:A2). Checked
    // after the operator scans, so -5+1 is still an addition of -5 and 1
    // rather than the negation of 5+1. A plain signed number never reaches
    // here; Number() took it at the top.
    if (trimmed.startsWith('-') || trimmed.startsWith('+')) {
      const rest = trimmed.slice(1).trim();
      if (rest) {
        const v = this.evalSimpleExpression(rest, sheetId);
        const n = typeof v === 'number' ? v : Number(v);
        if (!isNaN(n)) return trimmed.startsWith('-') ? -n : n;
      }
    }

    return this.resolveValue(trimmed, sheetId);
  }

  // ── Helper methods ────────────────────────────────────────────────

  /**
   * Index of the ")" that closes the "(" at openIndex, or -1.
   * Parentheses inside "..." or '...' strings are not counted.
   */
  private closingParenIndex(expr: string, openIndex: number): number {
    let depth = 0;
    let quote = '';
    for (let i = openIndex; i < expr.length; i++) {
      const ch = expr[i];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '(') {
        depth++;
      } else if (ch === ')') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  private cellKey(row: number, col: number): string {
    return `${row}:${col}`;
  }

  private parseCellRef(ref: string): { col: number; row: number } | null {
    const match = ref.match(/^([A-Z]+)(\d+)$/i);
    if (!match) return null;
    const col = this.colLetterToIndex(match[1].toUpperCase());
    const row = parseInt(match[2], 10) - 1;
    if (row < 0) return null;
    // Past Number.MAX_SAFE_INTEGER, `r++` stops making progress, so the loops
    // in rangeCells() and countRangeContent() never advance. COUNTA of such a
    // reference does not terminate at all; a function that collects cells only
    // escapes after ~10s, when the array it is filling hits its 2^32 length
    // limit and throws. A sheet cannot have a row or column index this large,
    // so the reference is refused here, where every range path parses its ends.
    if (!Number.isSafeInteger(row) || !Number.isSafeInteger(col)) return null;
    return { col, row };
  }

  private colToLetter(col: number): string {
    let result = '';
    let c = col;
    while (c >= 0) {
      result = String.fromCharCode((c % 26) + 65) + result;
      c = Math.floor(c / 26) - 1;
    }
    return result;
  }

  private colLetterToIndex(letters: string): number {
    let result = 0;
    for (let i = 0; i < letters.length; i++) {
      result = result * 26 + (letters.charCodeAt(i) - 64);
    }
    return result - 1;
  }

  getCellAddress(row: number, col: number): string {
    return `${this.colToLetter(col)}${row + 1}`;
  }

  // ── Statistics ────────────────────────────────────────────────────

  getCellCount(): number {
    let count = 0;
    for (const sheet of this.sheets) {
      for (const cell of Object.values(sheet.cells)) {
        if (cell.value !== '' || cell.formula) {
          count++;
        }
      }
    }
    return count;
  }

  getSheetCount(): number {
    return this.sheets.length;
  }

  // ── CSV ───────────────────────────────────────────────────────────

  exportCSV(sheetId?: string): string {
    const sheet = sheetId ? this.getSheet(sheetId) : this.getActiveSheet();
    if (!sheet) return '';

    let maxRow = -1;
    let maxCol = -1;
    for (const key of Object.keys(sheet.cells)) {
      const [r, c] = key.split(':').map(Number);
      if (r > maxRow) maxRow = r;
      if (c > maxCol) maxCol = c;
    }

    if (maxRow < 0 || maxCol < 0) return '';

    const rows: string[] = [];
    for (let r = 0; r <= maxRow; r++) {
      const cols: string[] = [];
      for (let c = 0; c <= maxCol; c++) {
        const cell = sheet.cells[this.cellKey(r, c)];
        if (cell) {
          const val =
            cell.computedValue !== undefined
              ? String(cell.computedValue)
              : cell.value;
          if (val.includes(',') || val.includes('"') || val.includes('\n')) {
            cols.push(`"${val.replace(/"/g, '""')}"`);
          } else {
            cols.push(val);
          }
        } else {
          cols.push('');
        }
      }
      rows.push(cols.join(','));
    }
    return rows.join('\n');
  }

  importCSV(csv: string, sheetId?: string): void {
    const sheet = sheetId ? this.getSheet(sheetId) : this.getActiveSheet();
    if (!sheet) return;

    sheet.cells = {};

    const rows = this.parseCSV(csv);
    for (let r = 0; r < rows.length; r++) {
      const values = rows[r];
      for (let c = 0; c < values.length; c++) {
        const val = values[c];
        if (val !== '') {
          sheet.cells[this.cellKey(r, c)] = { value: val };
        }
      }
    }

    this.recalculate();
  }

  /**
   * Split CSV text into rows of fields (RFC 4180). A quoted field may hold
   * commas, doubled quotes and line breaks, as exportCSV writes them; a row
   * ends at a \n or \r\n outside quotes.
   */
  private parseCSV(csv: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < csv.length; i++) {
      const ch = csv[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < csv.length && csv[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(current);
        current = '';
      } else if (ch === '\n' || (ch === '\r' && csv[i + 1] === '\n')) {
        if (ch === '\r') i++;
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(current);
    rows.push(row);
    return rows;
  }

  // ── JSON serialization ───────────────────────────────────────────

  toJSON(): object {
    return {
      sheets: this.sheets.map((sheet) => ({
        id: sheet.id,
        name: sheet.name,
        cells: sheet.cells,
        columnWidths: sheet.columnWidths,
        rowHeights: sheet.rowHeights,
      })),
      activeSheetId: this.activeSheetId,
    };
  }

  static fromJSON(json: {
    sheets: Sheet[];
    activeSheetId: string;
  }): SpreadsheetModel {
    const model = new SpreadsheetModel();
    model.sheets = json.sheets.map((s) => ({
      id: s.id,
      name: s.name,
      // Copy each cell, not just the map: recalculate() below writes
      // computedValue, which must not reach back into the caller's JSON.
      cells: Object.fromEntries(
        Object.entries(s.cells ?? {}).map(([key, cell]) => [key, { ...cell }]),
      ),
      columnWidths: s.columnWidths ? { ...s.columnWidths } : {},
      rowHeights: s.rowHeights ? { ...s.rowHeights } : {},
    }));
    model.activeSheetId = json.activeSheetId;
    // A saved computedValue is a cache of what the formula meant when it was
    // written. Trusting it shows the reader a stale number whenever an input
    // or the evaluator has changed since the save, with nothing on screen to
    // say so, and the stale value also flows into CSV and XLS exports.
    // Recomputing on load is what a spreadsheet is expected to do. Cost: one
    // recalculate() per load, the same pass every setCell already runs, and
    // it returns immediately when the workbook holds no formulas.
    model.recalculate();
    return model;
  }
}
