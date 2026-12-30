import { useState, useMemo } from 'react';
import { sanitizeHtml } from '@eoffice/core';
import { cellText } from '../hooks/useDatabase';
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

/**
 * One spelling for each decimal number, so that 2.50 and 2.5 are equal, or null
 * for text that is not one. Number() would round long numbers and accept 0x10.
 */
function decimal(text: string): string | null {
  const match = /^([+-]?)(?=\.?\d)(\d*)(?:\.(\d*))?$/.exec(text.trim());
  if (!match) return null;
  const whole = match[2].replace(/^0+/, '') || '0';
  const fraction = (match[3] ?? '').replace(/(?<!0)0+$/, '');
  const size = fraction ? `${whole}.${fraction}` : whole;
  return match[1] === '-' && size !== '0' ? `-${size}` : size;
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
      filteredRows = filteredRows.filter((r) => cellText(r, whereCol) === whereText);
    } else if (whereNumber !== undefined) {
      const wanted = decimal(whereNumber);
      filteredRows = filteredRows.filter((r) => decimal(cellText(r, whereCol)) === wanted);
    }

    const header = colNames.map((name) => name.padEnd(15)).join(' | ');
    const sep = colNames.map(() => '—'.repeat(15)).join('-+-');
    const rows = filteredRows.map((r) =>
      colNames.map((name) => (cellText(r, name) || '').padEnd(15)).join(' | ')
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
