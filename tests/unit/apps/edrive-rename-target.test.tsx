import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../../apps/edrive/src/App';

const FILES = [
  { id: 'a', name: 'report.docx', type: 'file', size: 10, parentId: null },
  { id: 'b', name: 'budget.xlsx', type: 'file', size: 20, parentId: null },
];

const card = (name: string) => screen.getByText(name, { selector: '.file-card-name' });
const names = () => [...document.querySelectorAll('.file-card-name')].map((el) => el.textContent);
const renameInput = () => document.querySelector<HTMLInputElement>('.file-preview-rename input');

/** Names sent to the server, by request path. */
const renames = () => vi.mocked(fetch).mock.calls
  .filter(([, init]) => init?.method === 'PUT')
  .map(([url, init]) => [new URL(String(url)).pathname, JSON.parse(String(init!.body)).name]);

describe('eDrive file details', () => {
  beforeEach(async () => {
    vi.mocked(fetch).mockImplementation(async () => new Response(JSON.stringify({ files: FILES })));
    localStorage.setItem('eoffice-auth-token', 'test');
    localStorage.setItem('eoffice-user', JSON.stringify({ id: '1', username: 'test', email: '', role: 'user' }));
    await act(async () => { render(<App />); });
  });
  afterEach(cleanup);

  it('renames the selected file', async () => {
    fireEvent.click(card('report.docx'));
    fireEvent.click(screen.getByText('✏️ Rename'));
    fireEvent.change(renameInput()!, { target: { value: 'summary.docx' } });
    await act(async () => { fireEvent.keyDown(renameInput()!, { key: 'Enter' }); });

    expect(names()).toEqual(['summary.docx', 'budget.xlsx']);
    expect(renames()).toEqual([['/api/drive/a', 'summary.docx']]);
  });

  it('closes the rename box when another file is selected', () => {
    fireEvent.click(card('report.docx'));
    fireEvent.click(screen.getByText('✏️ Rename'));
    fireEvent.click(card('budget.xlsx'));

    expect(renameInput()).toBeNull();
    expect(document.querySelector('.file-preview-name')?.textContent).toBe('budget.xlsx');
  });

  it('does not give the next file the name of the previous one', async () => {
    fireEvent.click(card('report.docx'));
    fireEvent.click(screen.getByText('✏️ Rename'));
    fireEvent.click(card('budget.xlsx'));
    await act(async () => { fireEvent.click(screen.getByText('✏️ Rename')); });

    expect(names()).toEqual(['report.docx', 'budget.xlsx']);
    expect(renames()).toEqual([]);
    expect(renameInput()?.value).toBe('budget.xlsx');
  });

  it('shows the share link of the selected file only', async () => {
    fireEvent.click(card('report.docx'));
    await act(async () => { fireEvent.click(screen.getByText(/Share$/)); });
    expect(document.querySelector('.file-preview-link-text')?.textContent).toMatch(/\/a$/);

    fireEvent.click(card('budget.xlsx'));
    expect(document.querySelector('.file-preview-link-text')).toBeNull();
  });
});
