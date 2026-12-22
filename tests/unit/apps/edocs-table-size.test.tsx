import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import Toolbar from '../../../apps/edocs/src/components/Toolbar';

it('lets the user set the table size before inserting it', async () => {
  const user = userEvent.setup();
  const onInsertTable = vi.fn();
  const noop = vi.fn();
  render(
    <Toolbar
      formatState={{ bold: false, italic: false, underline: false, heading: false, list: false }}
      onFormat={noop} onHeading={noop} onUndo={noop} onRedo={noop} onExport={noop}
      onInsertTable={onInsertTable} onInsertImage={noop} onFindReplace={noop}
    />,
  );
  await user.click(screen.getByTitle('Insert Table'));
  await user.click(screen.getByLabelText(/Rows/));
  await user.keyboard('{Control>}a{/Control}5');
  expect(screen.getByLabelText(/Rows/)).toHaveValue(5);
  await user.click(screen.getByLabelText(/Cols/));
  await user.click(screen.getByRole('button', { name: 'Insert Table' }));
  expect(onInsertTable).toHaveBeenCalledWith(5, 3);
  expect(screen.queryByLabelText(/Rows/)).toBeNull();
});
