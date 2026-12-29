import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSpreadsheet } from '../../../apps/esheets/src/hooks/useSpreadsheet';

it('merges cells on the active sheet only', () => {
  const { result } = renderHook(() => useSpreadsheet());
  const first = result.current.activeSheetId;
  act(() => {
    result.current.selectCell(0, 0);
    result.current.setSelection(0, 0, 0, 1);
    result.current.mergeCells();
  });
  expect(result.current.mergedCells).toHaveLength(1);

  act(() => result.current.addSheet('Sheet 2'));
  expect(result.current.mergedCells).toHaveLength(0);

  // Unmerging the same range on the second sheet leaves the first one alone.
  act(() => {
    result.current.selectCell(0, 0);
    result.current.unmergeCells();
    result.current.switchSheet(first);
  });
  expect(result.current.mergedCells).toHaveLength(1);
});
