import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Load the page: a fresh copy of the app, with the same localStorage. */
async function openPlanner() {
  cleanup();
  vi.resetModules();
  const { default: App } = await import('../../../apps/eplanner/src/App');
  await act(async () => { render(<App />); });
}

const addTask = () => fireEvent.click(screen.getByText('＋ Add Task'));

function rename(from: string, to: string) {
  fireEvent.click(screen.getByText(from));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: to } });
  fireEvent.click(screen.getByText('Save'));
}

function remove(title: string) {
  fireEvent.click(screen.getByText(title));
  fireEvent.click(screen.getByText('Delete'));
}

function addColumn(name: string) {
  fireEvent.click(screen.getByText('Add Column'));
  const input = screen.getByPlaceholderText('e.g., In Review');
  fireEvent.change(input, { target: { value: name } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

const saved = () => JSON.parse(localStorage.getItem('eplanner-data') ?? '{}');
const titles = () => saved().tasks.map((t: { title: string }) => t.title);
const ids = (key: 'tasks' | 'columns') => saved()[key].map((item: { id: string }) => item.id);

describe('ePlanner after the page is reloaded', () => {
  beforeEach(() => {
    vi.mocked(fetch).mockRejectedValue(new Error('offline'));
    localStorage.setItem('eoffice-auth-token', 'test');
    localStorage.setItem('eoffice-user', JSON.stringify({ id: '1', username: 'test', email: '', role: 'user' }));
  });
  afterEach(cleanup);

  it('edits only the new task', async () => {
    await openPlanner();
    addTask();
    rename('New Task', 'Order parts');

    await openPlanner();
    addTask();
    rename('New Task', 'Book a room');

    expect(titles().slice(5)).toEqual(['Order parts', 'Book a room']);
  });

  it('deletes only the new task', async () => {
    await openPlanner();
    addTask();
    rename('New Task', 'Order parts');

    await openPlanner();
    addTask();
    remove('New Task');

    expect(titles().slice(5)).toEqual(['Order parts']);
  });

  it('removes only the new column', async () => {
    await openPlanner();
    addColumn('Review');

    await openPlanner();
    addColumn('Blocked');
    const buttons = screen.getAllByTitle('Remove column');
    fireEvent.click(buttons[buttons.length - 1]);

    expect(saved().columns.map((c: { label: string }) => c.label)).toEqual(['To Do', 'In Progress', 'Done', 'Review']);
  });

  it('gives a new id to a task that was saved with the id of another one', async () => {
    const task = { description: '', status: 'To Do', priority: 'medium', dueDate: '', tags: [] };
    localStorage.setItem('eplanner-data', JSON.stringify({
      tasks: [
        { ...task, id: 'task-6', title: 'Order parts' },
        { ...task, id: 'task-6', title: 'Book a room' },
        { ...task, id: 'task-7', title: 'Send invites' },
      ],
      columns: [{ id: 'col-1', label: 'To Do', emoji: '' }],
    }));

    await openPlanner();
    expect(ids('tasks')).toEqual(['task-6', 'task-8', 'task-7']);

    remove('Book a room');
    expect(titles()).toEqual(['Order parts', 'Send invites']);
  });

  it('keeps a saved board that has ids of another form', async () => {
    const task = { title: 'Order parts', description: '', status: 'To Do', priority: 'medium', dueDate: '', tags: [] };
    localStorage.setItem('eplanner-data', JSON.stringify({
      tasks: [{ ...task, id: 6 }, { ...task, id: 'imported', title: 'Book a room' }],
      columns: [{ id: 'col-1', label: 'To Do', emoji: '' }],
    }));

    await openPlanner();
    expect(titles()).toEqual(['Order parts', 'Book a room']);
  });

  describe('with a damaged saved board', () => {
    const task = { id: 'task-6', title: 'Order parts', description: '', status: 'To Do', priority: 'medium', dueDate: '', tags: [] };
    const column = { id: 'col-4', label: 'Review', emoji: '' };
    const save = (board: unknown) => localStorage.setItem('eplanner-data', JSON.stringify(board));

    it('keeps the tasks when the columns are null', async () => {
      save({ tasks: [task], columns: null });
      await openPlanner();
      expect(saved().tasks).toEqual([task]);
      expect(ids('columns')).toEqual(['col-1', 'col-2', 'col-3']);
    });

    it('keeps the columns when the tasks are null', async () => {
      save({ tasks: null, columns: [column] });
      await openPlanner();
      expect(saved().columns).toEqual([column]);
    });

    it('keeps the other tasks and columns when an entry is null', async () => {
      save({ tasks: [null, task], columns: [column, null] });
      await openPlanner();
      expect(saved()).toEqual({ tasks: [task], columns: [column] });
    });

    it('starts with the sample board when the saved value is null', async () => {
      save(null);
      await openPlanner();
      expect(ids('tasks')).toHaveLength(5);
    });
  });

  it.each([
    ['task-Infinity', 'task-6'],
    ['task-99999999999999999999', 'task-6'],
    ['x-task-50', 'task-51'],
  ])('reads only a whole number at the end of an id (%s)', async (id, next) => {
    const task = { title: 'Order parts', description: '', status: 'To Do', priority: 'medium', dueDate: '', tags: [] };
    localStorage.setItem('eplanner-data', JSON.stringify({ tasks: [{ ...task, id }], columns: [] }));

    await openPlanner();
    addTask();
    expect(ids('tasks')).toEqual([id, next]);
  });

  it('starts with the sample board when nothing is saved', async () => {
    await openPlanner();
    addTask();
    expect(ids('tasks')).toEqual(['task-1', 'task-2', 'task-3', 'task-4', 'task-5', 'task-6']);
    expect(ids('columns')).toEqual(['col-1', 'col-2', 'col-3']);
  });
});
