import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TableView from '../../../apps/edb/src/components/TableView';
import TopBar from '../../../apps/edb/src/components/TopBar';
import { useDatabase } from '../../../apps/edb/src/hooks/useDatabase';

const noop = () => {};

/** The import button and the grid, wired as in the eDB app. */
function ImportAndGrid() {
  const db = useDatabase();
  return (
    <>
      <TopBar
        onNewTable={noop} ebotOpen={false} onToggleEBot={noop} connected={false}
        currentView="table" onViewChange={noop}
        onImportCSV={(csv) => db.importCSV(db.selectedTableId!, csv)}
      />
      <TableView table={db.selectedTable} onInsertRow={noop} onUpdateRow={noop} onDeleteRow={noop} />
    </>
  );
}

/** Import a CSV file into the `users` table (id, name, email and 3 rows) and read the grid back. */
async function importCSV(csv: string) {
  const { container } = render(<ImportAndGrid />);
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([csv], 'users.csv', { type: 'text/csv' })] } });
  await screen.findByText(/^users — (?!3 rows)/);

  const cells = (row: Element, tag: string) => [...row.querySelectorAll(tag)].slice(1, -1).map((c) => c.textContent);
  return {
    columns: cells(container.querySelector('.table-grid thead tr')!, 'th').map((h) => h!.replace(/ \(.*/, '')),
    rows: [...container.querySelectorAll('.table-grid tbody tr')].slice(3).map((tr) => cells(tr, 'td')),
  };
}

describe('eDB CSV import', () => {
  afterEach(cleanup);

  it('reads plain rows', async () => {
    const { columns, rows } = await importCSV('id,name,email\n4,Dan,dan@eos.dev\n5, Eve , eve@eos.dev\n');
    expect(columns).toEqual(['id', 'name', 'email']);
    expect(rows).toEqual([['4', 'Dan', 'dan@eos.dev'], ['5', 'Eve', 'eve@eos.dev']]);
  });

  it('keeps a comma inside quotes in its own column', async () => {
    const { rows } = await importCSV('id,name,email\n4,"Doe, Jane",jane@eos.dev\n');
    expect(rows).toEqual([['4', 'Doe, Jane', 'jane@eos.dev']]);
  });

  it('reads a doubled quote as one quote', async () => {
    const { rows } = await importCSV('id,name,email\n4,"Dan ""Dee"" Doe",dan@eos.dev\n');
    expect(rows).toEqual([['4', 'Dan "Dee" Doe', 'dan@eos.dev']]);
  });

  it('keeps a line break inside quotes in one row', async () => {
    const { rows } = await importCSV('id,name,email\r\n4,"Dan\nDoe",dan@eos.dev\r\n5,Eve,eve@eos.dev\r\n');
    expect(rows).toEqual([['4', 'Dan\nDoe', 'dan@eos.dev'], ['5', 'Eve', 'eve@eos.dev']]);
  });

  it('adds one column for a quoted header with a comma', async () => {
    const { columns, rows } = await importCSV('id,"City, country"\n4,"Pune, India"\n');
    expect(columns).toEqual(['id', 'name', 'email', 'City, country']);
    expect(rows).toEqual([['4', '', '', 'Pune, India']]);
  });

  it('keeps empty fields and leaves out blank lines', async () => {
    const { rows } = await importCSV('id,name,email\n4,,dan@eos.dev\n\n5,"",\n\n');
    expect(rows).toEqual([['4', '', 'dan@eos.dev'], ['5', '', '']]);
  });
});
