import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ownZone = process.env.TZ;

/** Run the following tests as a user in this time zone. */
function useTimeZone(zone: string, winterOffsetHours: number) {
  process.env.TZ = zone;
  // Stop here if the runtime did not take the zone: the tests below would pass without testing it.
  expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(-winterOffsetHours * 60 || 0);
}

async function openPlanner() {
  const { default: App } = await import('../../../apps/eplanner/src/App');
  await act(async () => { render(<App />); });
}

const openGantt = () => fireEvent.click(screen.getByText('📊 Gantt'));

function saveBoard(dueDates: Record<string, string>) {
  const tasks = Object.entries(dueDates).map(([title, dueDate], i) => (
    { id: `task-${i + 1}`, title, description: '', status: 'To Do', priority: 'medium', dueDate, tags: [] }
  ));
  localStorage.setItem('eplanner-data', JSON.stringify({ tasks, columns: [{ id: 'col-1', label: 'To Do', emoji: '' }] }));
}

/** The header labels of the days that the bar of a task covers. Every second day has a label; the others are ''. */
function barDays(title: string): string[] {
  const row = [...document.querySelectorAll('.gantt-row')]
    .find((r) => r.querySelector('.gantt-task-name')?.textContent === title);
  if (!row) throw new Error(`no Gantt row for "${title}"`);
  const labels = [...document.querySelectorAll('.gantt-day-label')].map((cell) => cell.textContent ?? '');
  const bar = row.querySelector<HTMLElement>('.gantt-bar')!;
  const first = Math.round((parseFloat(bar.style.left) * labels.length) / 100);
  const count = Math.round((parseFloat(bar.style.width) * labels.length) / 100);
  return labels.slice(first, first + count);
}

/** The header label of the last day of the bar: the day the task is due. */
const dueColumn = (title: string) => barDays(title).at(-1);

describe('ePlanner Gantt chart', () => {
  beforeEach(() => {
    vi.mocked(fetch).mockRejectedValue(new Error('offline'));
    localStorage.setItem('eoffice-auth-token', 'test');
    localStorage.setItem('eoffice-user', JSON.stringify({ id: '1', username: 'test', email: '', role: 'user' }));
  });
  afterEach(cleanup);
  afterAll(() => {
    if (ownZone === undefined) delete process.env.TZ;
    else process.env.TZ = ownZone;
  });

  describe.each([
    ['UTC', 0],
    ['Asia/Kolkata', 5.5],
    ['Pacific/Kiritimati', 14],
    ['Europe/London', 0],
    ['America/New_York', -5],
    ['America/Sao_Paulo', -3],
    ['America/Los_Angeles', -8],
    ['Pacific/Pago_Pago', -11],
  ])('for a user in %s', (zone, offset) => {
    beforeEach(() => useTimeZone(zone, offset));

    it('ends each bar of the sample board under its due date', async () => {
      await openPlanner();
      openGantt();

      expect(dueColumn('Set up CI/CD pipeline')).toBe('4/8');
      expect(dueColumn('Design landing page')).toBe('4/10');
      expect(dueColumn('Code review tool')).toBe('4/20');
    });

    it('starts the chart three days before the first due date', async () => {
      await openPlanner();
      openGantt();

      // The first task is due on 5 April.
      expect(document.querySelector('.gantt-day-label')?.textContent).toBe('4/2');
      expect(barDays('Write API documentation')).toEqual(['4/2', '', '4/4', '']);
    });

    it('ends the bar under the date that was picked in the task', async () => {
      await openPlanner();
      fireEvent.click(screen.getByText('Design landing page'));
      fireEvent.change(screen.getByLabelText('Due Date'), { target: { value: '2026-04-12' } });
      fireEvent.click(screen.getByText('Save'));
      openGantt();

      expect(barDays('Design landing page')).toEqual(['', '4/10', '', '4/12']);
    });

    it('ends the bar under the due date at the end of a month and of a year', async () => {
      saveBoard({ 'Order parts': '2026-12-28', 'Book a room': '2026-12-31', 'Send invites': '2027-01-02' });
      await openPlanner();
      openGantt();

      expect(dueColumn('Book a room')).toBe('12/31');
      expect(dueColumn('Send invites')).toBe('1/2');
    });
  });

  describe.each([
    // East of Greenwich the chart was right, except when its first three days held the change to summer time.
    ['Europe/Berlin', 'the clocks have just gone forward', 1, { first: '2026-03-30', second: '2026-03-31', third: '2026-04-02' }, ['3/31', '4/2']],
    ['Europe/Berlin', 'the clocks go back', 1, { first: '2026-10-23', second: '2026-10-26', third: '2026-10-28' }, ['10/26', '10/28']],
    ['Australia/Sydney', 'the clocks have just gone forward', 11, { first: '2026-10-05', second: '2026-10-06', third: '2026-10-08' }, ['10/6', '10/8']],
    ['America/New_York', 'the clocks go forward', -5, { first: '2026-03-06', second: '2026-03-09', third: '2026-03-11' }, ['3/9', '3/11']],
    ['America/New_York', 'the clocks go back', -5, { first: '2026-10-30', second: '2026-11-02', third: '2026-11-04' }, ['11/2', '11/4']],
  ])('for a user in %s when %s', (zone, _when, offset, board, expected) => {
    beforeEach(() => useTimeZone(zone, offset));

    it('ends each bar under its due date', async () => {
      saveBoard(board);
      await openPlanner();
      openGantt();

      expect([dueColumn('second'), dueColumn('third')]).toEqual(expected);
    });
  });
});
