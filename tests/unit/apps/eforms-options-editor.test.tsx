import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import FieldEditor from '../../../apps/eforms/src/components/FieldEditor';
import { useFormBuilder } from '../../../apps/eforms/src/hooks/useFormBuilder';

function Department() {
  const form = useFormBuilder();
  const field = form.fields.find((f) => f.label === 'Department')!;
  return (
    <>
      <FieldEditor field={field} fields={form.fields} onUpdate={form.updateField} />
      <output>{JSON.stringify(field.options)}</output>
    </>
  );
}

it('lets the user type a new option on a new line', async () => {
  const user = userEvent.setup();
  render(<Department />);
  await user.type(screen.getByLabelText(/Options/), '{Enter}Legal{Enter}');
  await user.tab();
  expect(JSON.parse(screen.getByRole('status').textContent!)).toEqual([
    'Engineering', 'Design', 'Marketing', 'Sales', 'Legal',
  ]);
});
