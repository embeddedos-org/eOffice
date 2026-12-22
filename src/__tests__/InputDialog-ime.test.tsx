/**
 * With a Japanese, Chinese or Korean input method, Enter accepts the suggested
 * characters. It must not submit the dialog at the same time.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import InputDialog from '../../apps/shared/InputDialog';

function open() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<InputDialog open title="New folder" label="Name" defaultValue="にほん" onConfirm={onConfirm} onCancel={onCancel} />);
  return { input: screen.getByLabelText('Name'), onConfirm, onCancel };
}

describe('InputDialog with an input method', () => {
  it('ignores Enter and Escape while composing', () => {
    const { input, onConfirm, onCancel } = open();
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('still submits with Enter and cancels with Escape', () => {
    const { input, onConfirm, onCancel } = open();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 });
    expect(onConfirm).toHaveBeenCalledWith('にほん');
    fireEvent.keyDown(input, { key: 'Escape', keyCode: 27 });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
