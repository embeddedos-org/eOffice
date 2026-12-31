import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../../apps/eforms/src/App';

/** Add a text field that is shown only when `dependsOn` equals `value`. */
function addConditionalField(label: string, dependsOn: string, value: string) {
  fireEvent.click(screen.getByText('＋ Add Field'));
  fireEvent.change(screen.getByLabelText('Label'), { target: { value: label } });
  fireEvent.click(screen.getByLabelText('Show conditionally'));
  const source = screen.getByLabelText('Show when field:');
  const option = within(source).getByText(dependsOn) as HTMLOptionElement;
  fireEvent.change(source, { target: { value: option.value } });
  fireEvent.change(screen.getByLabelText('Value'), { target: { value } });
}

/** The input of a question in the preview, or undefined when it is hidden. */
function question(label: string) {
  const field = [...document.querySelectorAll('.form-preview-field')]
    .find((el) => el.querySelector('.form-preview-label span')?.textContent === label);
  return field?.querySelector('input, select') as HTMLInputElement | undefined;
}

function answer(label: string, value: string) {
  fireEvent.change(question(label)!, { target: { value } });
}

/** Submit the form and return the cells of the new row, by column title. */
function submit() {
  fireEvent.submit(document.querySelector('form.form-preview')!);
  fireEvent.click(screen.getByText(/Responses \(/));
  const titles = [...document.querySelectorAll('.responses-table th')].map((el) => el.textContent!);
  const cells = document.querySelectorAll('.responses-table tbody tr:last-child td');
  return Object.fromEntries(titles.map((title, i) => [title, cells[i].textContent]));
}

describe('eForms answers to hidden questions', () => {
  beforeEach(() => {
    vi.mocked(fetch).mockRejectedValue(new Error('offline'));
    localStorage.setItem('eoffice-auth-token', 'test');
    localStorage.setItem('eoffice-user', JSON.stringify({ id: '1', username: 'test', email: '', role: 'user' }));
    render(<App />);
    addConditionalField('Which team?', 'Department', 'Engineering');
  });
  afterEach(cleanup);

  it('saves the answer to a conditional question that is shown', () => {
    fireEvent.click(screen.getByText('👁 Preview'));
    answer('Department', 'Engineering');
    answer('Which team?', 'Kernel');

    expect(submit()).toMatchObject({ Department: 'Engineering', 'Which team?': 'Kernel' });
  });

  it('does not save the answer to a question that was hidden again', () => {
    fireEvent.click(screen.getByText('👁 Preview'));
    answer('Department', 'Engineering');
    answer('Which team?', 'Kernel');
    answer('Department', 'Design');
    expect(question('Which team?')).toBeUndefined();

    expect(submit()).toMatchObject({ Department: 'Design', 'Which team?': '—' });
  });

  it('hides a question that depends on a hidden question', () => {
    addConditionalField('Which board?', 'Which team?', 'Kernel');
    fireEvent.click(screen.getByText('👁 Preview'));
    answer('Department', 'Engineering');
    answer('Which team?', 'Kernel');
    answer('Which board?', 'EPU');
    answer('Department', 'Design');
    expect(question('Which board?')).toBeUndefined();

    expect(submit()).toMatchObject({ 'Which team?': '—', 'Which board?': '—' });
  });

  it('brings the answer back when the question is shown again', () => {
    fireEvent.click(screen.getByText('👁 Preview'));
    answer('Department', 'Engineering');
    answer('Which team?', 'Kernel');
    answer('Department', 'Design');
    answer('Department', 'Engineering');

    expect(question('Which team?')?.value).toBe('Kernel');
    expect(submit()).toMatchObject({ 'Which team?': 'Kernel' });
  });

  it('opens a form in which two questions depend on each other', () => {
    addConditionalField('Which board?', 'Which team?', 'Kernel');
    fireEvent.click(screen.getByText('Which team?', { selector: '.form-field-label' }));
    const source = screen.getByLabelText('Show when field:');
    const option = within(source).getByText('Which board?') as HTMLOptionElement;
    fireEvent.change(source, { target: { value: option.value } });
    fireEvent.click(screen.getByText('👁 Preview'));

    expect(question('Which team?')).toBeUndefined();
    expect(question('Which board?')).toBeUndefined();
    expect(question('Department')).toBeDefined();
  });
});
