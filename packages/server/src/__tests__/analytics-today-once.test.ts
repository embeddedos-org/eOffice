/**
 * The analytics service saves today's counters to disk every minute. The stats
 * it reports are the saved days plus the live counters, so today must not be
 * listed (and added to the 7-day totals) a second time from its saved copy.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

// The service only uses FileStore; keep the SQLite store from opening a database.
vi.mock('../storage/sqlite-store', () => ({ createStore: vi.fn() }));

const NOW = new Date('2026-03-10T12:00:00Z');
const MINUTE = 60_000;

let home: string;
let analytics: typeof import('../services/analytics');

function saveDay(date: string, totalEvents: number): void {
  const dir = path.join(home, '.eoffice', 'data', 'analytics', 'daily-stats');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${date}.json`), JSON.stringify({
    date, uniqueUsers: ['u1'], totalEvents, pageViews: 0, featureUses: 0, apiCalls: 0,
    errors: 0, crashes: 0, appUsage: {}, featureUsage: {}, topActions: {},
  }));
}

function track(count: number): void {
  for (let i = 0; i < count; i++) {
    analytics.trackEvent({ type: 'error', app: 'edocs', action: 'save', userId: 'u1' });
  }
}

describe('analytics stats after the periodic save', () => {
  beforeEach(async () => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-analytics-'));
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    vi.useFakeTimers({ now: NOW });
    vi.resetModules();
    analytics = await import('../services/analytics');
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    fs.rmSync(home, { recursive: true, force: true });
  });

  it('lists today once', () => {
    track(3);
    vi.advanceTimersByTime(MINUTE);
    expect(analytics.getStats(7).map((s) => [s.date, s.totalEvents])).toEqual([['2026-03-10', 3]]);
  });

  it('counts today once in the 7-day totals and the daily trend', () => {
    track(3);
    vi.advanceTimersByTime(MINUTE);
    const dashboard = analytics.getDashboard() as {
      today: { totalEvents: number };
      last7Days: Record<string, number>;
      dailyTrend: Array<{ date: string }>;
    };
    expect(dashboard.today.totalEvents).toBe(3);
    expect(dashboard.last7Days).toEqual({ events: 3, users: 1, errors: 3, crashes: 0 });
    expect(dashboard.dailyTrend.map((d) => d.date)).toEqual(['2026-03-10']);
  });

  it('reports events tracked since the last save', () => {
    track(3);
    vi.advanceTimersByTime(MINUTE);
    track(2);
    expect(analytics.getStats(1).map((s) => s.totalEvents)).toEqual([5]);
  });

  it('returns the number of days asked for, with the saved days kept', () => {
    saveDay('2026-03-09', 10);
    saveDay('2026-03-08', 20);
    track(1);
    vi.advanceTimersByTime(MINUTE);
    expect(analytics.getStats(3).map((s) => [s.date, s.totalEvents])).toEqual([
      ['2026-03-10', 1], ['2026-03-09', 10], ['2026-03-08', 20],
    ]);
  });
});
