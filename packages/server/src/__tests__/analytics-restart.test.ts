// @ts-nocheck
/** Daily analytics have to survive a server restart and count people, not visits. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

// The service only uses FileStore; keep the SQLite store from opening a database.
vi.mock('../storage/sqlite-store', () => ({ createStore: vi.fn() }));

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
let home;

/** Load the service as a freshly started server does. */
async function start() {
  vi.clearAllTimers();
  vi.resetModules();
  return import('../services/analytics');
}

const visit = (userId) => ({ type: 'page_view', app: 'edocs', action: 'home', userId });

describe('analytics', () => {
  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-analytics-'));
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    vi.useFakeTimers({ now: new Date('2026-03-10T12:00:00Z') });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    fs.rmSync(home, { recursive: true, force: true });
  });

  it('continues the counters of the day after a restart', async () => {
    let analytics = await start();
    analytics.trackEvent(visit('u1'));
    analytics.trackEvent(visit('u2'));
    vi.advanceTimersByTime(MINUTE);

    analytics = await start();
    analytics.trackEvent(visit('u1'));
    expect(analytics.getDashboard()).toMatchObject({
      today: { totalEvents: 3, pageViews: 3, uniqueUsers: 2 },
      appRanking: [{ app: 'edocs', count: 3 }],
    });

    vi.advanceTimersByTime(MINUTE);
    const saved = path.join(home, '.eoffice', 'data', 'analytics', 'daily-stats', '2026-03-10.json');
    expect(JSON.parse(fs.readFileSync(saved, 'utf8')).totalEvents).toBe(3);
  });

  it('counts a user who comes back on another day once', async () => {
    const analytics = await start();
    analytics.trackEvent(visit('u1'));
    vi.setSystemTime(Date.now() + DAY);
    analytics.trackEvent(visit('u1'));
    analytics.trackEvent(visit('u2'));
    expect(analytics.getDashboard().last7Days).toMatchObject({ events: 3, users: 2 });
  });
});
