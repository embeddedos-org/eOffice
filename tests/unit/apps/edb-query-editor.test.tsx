import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import QueryEditor from '../../../apps/edb/src/components/QueryEditor';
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

/** The query editor on the tables that eDB starts with (users, projects), plus `stock`. */
function Editor() {
  const db = useDatabase();
  return <QueryEditor tables={[...db.tables, stock]} />;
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
