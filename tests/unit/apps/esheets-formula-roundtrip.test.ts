import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSpreadsheet } from '../../../apps/esheets/src/hooks/useSpreadsheet';

function withFormulaInA1() {
  const { result } = renderHook(() => useSpreadsheet());
  act(() => {
    result.current.setCell(0, 0, '=1+2');
    result.current.selectCell(0, 0);
  });
  expect(result.current.getCell(0, 0)?.computedValue).toBe(3);
  return result;
}

it('shows a formula with one equals sign', () => {
  expect(withFormulaInA1().current.editValue).toBe('=1+2');
});

it('keeps a formula working when it is opened and saved unchanged', () => {
  const result = withFormulaInA1();
  act(() => result.current.startEditing(0, 0));
  act(() => result.current.commitEdit());
  expect(result.current.getCell(0, 0)?.computedValue).toBe(3);
});

it('keeps a formula working when it is copied', () => {
  const result = withFormulaInA1();
  act(() => result.current.copySelection());
  act(() => result.current.selectCell(1, 0));
  act(() => result.current.pasteSelection());
  expect(result.current.getCell(1, 0)?.value).toBe('=1+2');
  expect(result.current.getCell(1, 0)?.computedValue).toBe(3);
});
