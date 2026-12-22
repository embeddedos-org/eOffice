import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSpreadsheet } from '../../../apps/esheets/src/hooks/useSpreadsheet';

function withValueInA1() {
  const hook = renderHook(() => useSpreadsheet());
  act(() => {
    hook.result.current.setCell(0, 0, 'secret');
    hook.result.current.selectCell(0, 0);
  });
  return hook.result;
}

it('clears the formula bar when a sheet is added', () => {
  const result = withValueInA1();
  act(() => result.current.addSheet('Sheet 2'));
  expect(result.current.getCell(0, 0)).toBeUndefined();
  expect(result.current.editValue).toBe('');
  expect(result.current.activeCell).toBeNull();
});

it('clears the formula bar when the open sheet is removed', () => {
  const result = withValueInA1();
  const first = result.current.activeSheetId;
  act(() => {
    result.current.addSheet('Sheet 2');
    result.current.switchSheet(first);
    result.current.selectCell(0, 0);
    result.current.removeSheet(first);
  });
  expect(result.current.editValue).toBe('');
  expect(result.current.activeCell).toBeNull();
});
