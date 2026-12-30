import { useState, useMemo } from 'react';
import { sanitizeHtml } from '@eoffice/core';
import type { TableDef } from '../hooks/useDatabase';

interface QueryEditorProps {
  tables: TableDef[];
}

const SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'ADD', 'AND', 'OR', 'NOT',
  'IN', 'IS', 'NULL', 'LIKE', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'ON', 'AS', 'COUNT', 'SUM', 'AVG',
  'MAX', 'MIN', 'GROUP', 'HAVING', 'DISTINCT', 'BETWEEN', 'UNION', 'ALL',
];

/**
 * The queries the editor can run: SELECT columns FROM table, with an optional
 * WHERE column = value. The value is 'text' or a number. The whole query has
 * to match, so that no part of it is left out without a message.
 */
const SELECT_QUERY =
  /^\s*SELECT(?:\s*(\*)\s*|\s+(\S.*?)\s+)FROM\s+(\w+)(?:\s+WHERE\s+(\w+)\s*=\s*(?:'([^']*)'|(-?\d+(?:\.\d+)?)))?\s*(?:;\s*)?$/is;

/** Compare a cell, which holds text, with a number from a query. A blank cell is not 0. */
function isNumber(cell: string | undefined, value: string): boolean {
  const text = cell?.trim();
  if (!text) return false;
  // Number() rounds longer numbers, so two different ids could look the same.
  if (Math.abs(Number(value)) > Number.MAX_SAFE_INTEGER) return text === value;
  return Number(text) === Number(value);
}

function highlightSQL(sql: string): string {
  return sql.replace(/('[^']*')|(\b\d+\b)|(\b\w+\b)/g, (match, str, num, word) => {
    if (str) return `<span class="sql-string">${str}</span>`;
    if (num) return `<span class="sql-number">${num}</span>`;
    if (word && SQL_KEYWORDS.includes(word.toUpperCase())) {
      return `<span class="sql-keyword">${word}</span>`;
    }
    return match;
  });
}

export default function QueryEditor({ tables }: QueryEditorProps) {
  const [query, setQuery] = useState('SELECT * FROM users;');
  const [results, setResults] = useState('');
  const [isError, setIsError] = useState(false);

  const highlighted = useMemo(() => highlightSQL(query), [query]);

  const runQuery = () => {
    const fail = (message: string) => {
      setIsError(true);
      setResults(message);
    };

    const match = query.match(SELECT_QUERY);
    if (!match) {
      fail('Only queries like SELECT id, name FROM users WHERE id = 1 are supported in the demo query editor.');
      return;
    }
    const [, star, colList, tableName, whereCol, whereText, whereNumber] = match;

    const table = tables.find((t) => t.name === tableName);
    if (!table) {
      fail(`Error: Table "${tableName}" not found.`);
      return;
    }

    const colNames = star
      ? table.columns.map((c) => c.name)
      : colList.split(',').map((c) => c.trim());
    const unknownCol = [...colNames, ...(whereCol ? [whereCol] : [])]
      .find((name) => !table.columns.some((c) => c.name === name));
    if (unknownCol !== undefined) {
      fail(`Error: Column "${unknownCol}" not found in table "${tableName}".`);
      return;
    }

    let filteredRows = table.rows;
    if (whereText !== undefined) {
      filteredRows = filteredRows.filter((r) => r[whereCol] === whereText);
    } else if (whereNumber !== undefined) {
      filteredRows = filteredRows.filter((r) => isNumber(r[whereCol], whereNumber));
    }

    const header = colNames.map((name) => name.padEnd(15)).join(' | ');
    const sep = colNames.map(() => '—'.repeat(15)).join('-+-');
    const rows = filteredRows.map((r) =>
      colNames.map((name) => (r[name] || '').padEnd(15)).join(' | ')
    ).join('\n');
    setIsError(false);
    setResults(`${header}\n${sep}\n${rows}\n\n${filteredRows.length} row(s) returned.`);
  };

  return (
    <div className="query-editor">
      <div className="query-editor-header">
        <span>📝 Query Editor</span>
        <button onClick={runQuery}>▶ Run</button>
      </div>
      <div className="query-input-wrapper">
        <div
          className="query-highlight-layer"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(highlighted + '\n') }}
        />
        <textarea
          className="query-textarea"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter SQL query..."
          spellCheck={false}
        />
      </div>
      {results && (
        <div className={`query-results ${isError ? 'error' : ''}`}>{results}</div>
      )}
    </div>
  );
}
