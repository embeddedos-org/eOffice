import { useState, useCallback } from 'react';

export interface Column { name: string; type: string; }
export interface TableDef { id: string; name: string; columns: Column[]; rows: Record<string, string>[]; }

let nextId = 1;
const uid = () => `t${nextId++}`;

const SEED_TABLES: TableDef[] = [
  {
    id: uid(), name: 'users',
    columns: [{ name: 'id', type: 'INT' }, { name: 'name', type: 'TEXT' }, { name: 'email', type: 'TEXT' }],
    rows: [
      { id: '1', name: 'Alice', email: 'alice@eos.dev' },
      { id: '2', name: 'Bob', email: 'bob@eos.dev' },
      { id: '3', name: 'Carol', email: 'carol@eos.dev' },
    ],
  },
  {
    id: uid(), name: 'projects',
    columns: [{ name: 'id', type: 'INT' }, { name: 'title', type: 'TEXT' }, { name: 'owner_id', type: 'INT' }],
    rows: [
      { id: '1', title: 'eOffice', owner_id: '1' },
      { id: '2', title: 'eDB', owner_id: '2' },
    ],
  },
];

/**
 * Split CSV text into rows of fields (RFC 4180). A field in quotes may hold
 * commas, doubled quotes and line breaks, and is kept as it is; other fields
 * are trimmed. Blank lines are left out.
 */
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let inQuotes = false;

  const endField = () => {
    row.push(quoted ? field : field.trim());
    field = '';
    quoted = false;
  };
  const endRow = () => {
    const blank = row.length === 0 && !quoted && field.trim() === '';
    endField();
    if (!blank) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch !== '"') {
        field += ch;
      } else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = false;
      }
    } else if (ch === '"' && !quoted && field.trim() === '') {
      field = '';
      quoted = true;
      inQuotes = true;
    } else if (ch === ',') {
      endField();
    } else if (ch === '\n') {
      endRow();
    } else if (!quoted || ch.trim() !== '') {
      // Spaces and the \r of a line end after a closing quote are not text.
      field += ch;
    }
  }
  endRow();
  return rows;
}

/** The text of a cell. A row only counts for the columns it holds itself, not for names every object has. */
export function cellText(row: Record<string, string>, column: string): string {
  return Object.prototype.hasOwnProperty.call(row, column) ? row[column] : '';
}

/** A row that holds every column itself, blank where there is no value, also for a column named __proto__. */
function fullRow(columns: TableDef['columns'], data: Record<string, string>): Record<string, string> {
  return Object.fromEntries(columns.map((c) => [c.name, cellText(data, c.name)]));
}

export function useDatabase() {
  const [tables, setTables] = useState<TableDef[]>(SEED_TABLES);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(SEED_TABLES[0]?.id ?? null);

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;

  const createTable = useCallback((name: string) => {
    const id = uid();
    const newTable: TableDef = {
      id, name,
      columns: [{ name: 'id', type: 'INT' }, { name: 'value', type: 'TEXT' }],
      rows: [],
    };
    setTables((prev) => [...prev, newTable]);
    setSelectedTableId(id);
  }, []);

  const dropTable = useCallback((id: string) => {
    setTables((prev) => prev.filter((t) => t.id !== id));
    setSelectedTableId((prev) => (prev === id ? null : prev));
  }, []);

  const insertRow = useCallback((tableId: string, data?: Record<string, string>) => {
    setTables((prev) => prev.map((t) => {
      if (t.id !== tableId) return t;
      return { ...t, rows: [...t.rows, fullRow(t.columns, data ?? {})] };
    }));
  }, []);

  const importCSV = useCallback((tableId: string, csvText: string) => {
    const [headers, ...records] = parseCSV(csvText);
    if (records.length === 0) return;
    setTables((prev) => prev.map((t) => {
      if (t.id !== tableId) return t;
      // Add any missing columns
      const newCols = [...t.columns];
      headers.forEach((h) => {
        if (!newCols.find((c) => c.name === h)) {
          newCols.push({ name: h, type: 'TEXT' });
        }
      });
      // Parse rows
      const imported = records.map((vals) => Object.fromEntries(headers.map((h, j) => [h, vals[j] || ''])));
      const newRows = [...t.rows, ...imported].map((row) => fullRow(newCols, row));
      return { ...t, columns: newCols, rows: newRows };
    }));
  }, []);

  const updateRow = useCallback((tableId: string, rowIdx: number, col: string, value: string) => {
    setTables((prev) => prev.map((t) => {
      if (t.id !== tableId) return t;
      const rows = t.rows.map((r, i) => (i === rowIdx ? { ...r, [col]: value } : r));
      return { ...t, rows };
    }));
  }, []);

  const deleteRow = useCallback((tableId: string, rowIdx: number) => {
    setTables((prev) => prev.map((t) => {
      if (t.id !== tableId) return t;
      return { ...t, rows: t.rows.filter((_, i) => i !== rowIdx) };
    }));
  }, []);

  const totalRows = tables.reduce((sum, t) => sum + t.rows.length, 0);

  return {
    tables, selectedTableId, selectedTable, totalRows,
    setSelectedTableId, createTable, dropTable,
    insertRow, updateRow, deleteRow, importCSV,
  };
}
