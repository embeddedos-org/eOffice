import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import QueryEditor from '../../../apps/edb/src/components/QueryEditor';
import TableView from '../../../apps/edb/src/components/TableView';
import { useDatabase } from '../../../apps/edb/src/hooks/useDatabase';
import type { TableDef } from '../../../apps/edb/src/hooks/useDatabase';

const stock: TableDef = {
  id: 'stock',
  name: 'stock',
  columns: [{ name: 'item', type: 'TEXT' }, { name: 'qty', type: 'INT' }],
  rows: [
    { item: 'bolt', qty: '0' },
    { item: 'nut', qty: '' },
    { item: 'washer', qty: '2.50' },
    { item: 'spring', qty: '-3' },
    { item: 'pin' },
    { item: 'rivet', qty: '9007199254740992' },
    { item: 'screw', qty: '9007199254740993' },
  ],
};

/** Cells that Number() would mix up. Only the first row holds a value for toString. */
const codes: TableDef = {
  id: 'codes',
  name: 'codes',
  columns: [{ name: 'item', type: 'TEXT' }, { name: 'code', type: 'TEXT' }, { name: 'toString', type: 'TEXT' }],
  rows: [
    { item: 'hex', code: '0x10', toString: '5' } as unknown as Record<string, string>,
    { item: 'plain', code: '16' },
    { item: 'padded', code: ' +016.0 ' },
    { item: 'near', code: '0.1' },
    { item: 'long', code: '0.10000000000000000001' },
    { item: 'half', code: '.5' },
    { item: 'zero', code: '-0.0' },
    { item: 'dot', code: '.' },
    { item: 'power', code: '1e1' },
  ],
};

/** The query editor on the tables that eDB starts with (users, projects), plus `stock` and `codes`. */
function Editor() {
  const db = useDatabase();
  return <QueryEditor tables={[...db.tables, stock, codes]} />;
}

/** Type a query, press Run and read the results panel. */
function run(query: string) {
  const { container } = render(<Editor />);
  fireEvent.change(container.querySelector('textarea')!, { target: { value: query } });
  fireEvent.click(screen.getByText(/Run/));

  const panel = container.querySelector('.query-results')!;
  const text = panel.textContent!;
  if (panel.classList.contains('error')) return { error: text };
  const cells = (line: string) => line.split('|').map((c) => c.trim());
  const [header, , ...lines] = text.split('\n');
  return { columns: cells(header), rows: lines.slice(0, lines.indexOf('')).map(cells), count: lines.at(-1) };
}

const ALICE = ['1', 'Alice', 'alice@eos.dev'];
const BOB = ['2', 'Bob', 'bob@eos.dev'];
const CAROL = ['3', 'Carol', 'carol@eos.dev'];

describe('eDB query editor', () => {
  afterEach(cleanup);

  it('returns every row without WHERE', () => {
    const result = { columns: ['id', 'name', 'email'], rows: [ALICE, BOB, CAROL], count: '3 row(s) returned.' };
    expect(run('SELECT * FROM users;')).toEqual(result);
    cleanup();
    expect(run('\n  select *\n  from users\n')).toEqual(result);
  });

  it.each(['SELECT*FROM users', 'SELECT *FROM users', 'SELECT* FROM users'])('needs no spaces around *: %s', (query) => {
    expect(run(query)).toMatchObject({ columns: ['id', 'name', 'email'], rows: [ALICE, BOB, CAROL] });
  });

  it('compares with text in quotes', () => {
    expect(run("SELECT * FROM users WHERE name = 'Bob';")).toMatchObject({ rows: [BOB], count: '1 row(s) returned.' });
  });

  it('compares with a number without quotes', () => {
    expect(run('SELECT * FROM users WHERE id = 2;')).toMatchObject({ rows: [BOB], count: '1 row(s) returned.' });
  });

  it.each([
    ['0', [['bolt']]],
    ['2.5', [['washer']]],
    ['-3', [['spring']]],
    ['7', []],
    ['9007199254740992', [['rivet']]],
    ['9007199254740993', [['screw']]],
  ])('finds the rows where qty = %s, and no blank cells', (value, rows) => {
    expect(run(`SELECT item FROM stock WHERE qty = ${value}`)).toMatchObject({ rows });
  });

  it.each([
    ['16', [['plain'], ['padded']]],
    ['0.1', [['near']]],
    ['0.10000000000000000001', [['long']]],
    ['0.5', [['half']]],
    ['10', []],
    ['0', [['zero']]],
  ])('compares decimal numbers exactly: code = %s', (value, rows) => {
    expect(run(`SELECT item FROM codes WHERE code = ${value}`)).toMatchObject({ rows });
  });

  it('reads a column named like an object member only from the row', () => {
    expect(run('SELECT item FROM codes WHERE toString = 5')).toMatchObject({ rows: [['hex']] });
    cleanup();
    expect(run('SELECT toString FROM codes WHERE code = 16')).toMatchObject({ rows: [[''], ['']] });
  });

  it('compares a number with thousands of zeros without delay', () => {
    const long = `0.${'0'.repeat(50000)}1`;
    const table: TableDef = { ...codes, rows: [{ item: 'tiny', code: long }, { item: 'none', code: '0' }] };
    const { container } = render(<QueryEditor tables={[table]} />);
    fireEvent.change(container.querySelector('textarea')!, { target: { value: 'SELECT item FROM codes WHERE code = 0' } });
    const start = performance.now();
    fireEvent.click(screen.getByText(/Run/));
    expect(performance.now() - start).toBeLessThan(2000);
    expect(container.querySelector('.query-results')!.textContent).toMatch(/none\s+\n\n1 row\(s\) returned\.$/);
  });

  it('shows and queries an imported column named __proto__', () => {
    function App() {
      const db = useDatabase();
      const users = db.tables.find((t) => t.name === 'users')!;
      return (
        <>
          <button onClick={() => db.importCSV(users.id, 'id,__proto__\n9,1\n')}>Import</button>
          <button onClick={() => db.insertRow(users.id)}>Insert</button>
          <TableView table={users} onInsertRow={() => {}} onUpdateRow={() => {}} onDeleteRow={() => {}} />
          <QueryEditor tables={db.tables} />
        </>
      );
    }
    const { container } = render(<App />);
    fireEvent.click(screen.getByText('Import'));
    fireEvent.click(screen.getByText('Insert'));
    const grid = [...container.querySelectorAll('.table-grid tbody tr')]
      .map((tr) => [...tr.querySelectorAll('td')].slice(1, -1).map((td) => td.textContent));
    expect(grid).toEqual([[...ALICE, ''], [...BOB, ''], [...CAROL, ''], ['9', '', '', '1'], ['', '', '', '']]);

    const results = (query: string) => {
      fireEvent.change(container.querySelector('textarea')!, { target: { value: query } });
      fireEvent.click(screen.getByText(/Run/));
      return container.querySelector('.query-results')!.textContent;
    };
    expect(results('SELECT * FROM users')).toMatch(/5 row\(s\) returned\.$/);
    expect(results('SELECT id FROM users WHERE __proto__ = 1')).toMatch(/\n9\s+\n\n1 row\(s\) returned\.$/);
    expect(results("SELECT id FROM users WHERE __proto__ = ''")).toMatch(/4 row\(s\) returned\.$/);
  });

  it('shows the columns in the order they are asked for', () => {
    expect(run('SELECT email, id FROM users WHERE id = 1')).toMatchObject({
      columns: ['email', 'id'],
      rows: [['alice@eos.dev', '1']],
    });
  });

  it.each([
    'SELECT * FROM users WHERE id > 1',
    "SELECT * FROM users WHERE id = 1 OR name = 'Bob'",
    "SELECT * FROM users WHERE name = 'Bob' AND id = 1",
    "SELECT * FROM users WHERE name LIKE 'A%'",
    'SELECT * FROM users ORDER BY name DESC',
    'SELECT * FROM users LIMIT 1',
    'DELETE FROM users',
  ])('says that it cannot run: %s', (query) => {
    expect(run(query)).toEqual({ error: expect.stringMatching(/^Only .* are supported/) });
  });

  it.each([
    ['SELECT id, age FROM users', 'Error: Column "age" not found in table "users".'],
    ["SELECT id FROM users WHERE nmae = 'Bob'", 'Error: Column "nmae" not found in table "users".'],
    ['SELECT * FROM orders', 'Error: Table "orders" not found.'],
  ])('names what it cannot find: %s', (query, error) => {
    expect(run(query)).toEqual({ error });
  });
});
