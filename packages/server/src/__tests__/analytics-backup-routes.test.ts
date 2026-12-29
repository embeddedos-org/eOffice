// @ts-nocheck
/** The analytics and backup routes have to be reachable on the running server. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { request, startServer, tokenFor } from './helpers/server-process';

let server;
const ANALYTICS_ON = { EOFFICE_ANALYTICS: 'true' };
beforeAll(async () => { server = await startServer(ANALYTICS_ON); }, 60_000);
afterAll(async () => { await server?.stop('SIGKILL'); });

const call = async (role, method, url, body) => {
  const res = await request(server.url + url, {
    method,
    headers: { authorization: `Bearer ${tokenFor(role, role)}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: JSON.parse(res.text) };
};

describe('/api/analytics', () => {
  const event = { type: 'feature_use', app: 'constructor', action: 'export' };

  it('accepts events from a user and reports them to an admin', async () => {
    expect((await call('user', 'POST', '/api/analytics/event', event)).status).toBe(202);
    expect((await call('user', 'POST', '/api/analytics/crash', { app: 'edocs', error: 'boom' })).status).toBe(202);

    const { status, body } = await call('admin', 'GET', '/api/analytics/dashboard');
    expect(status).toBe(200);
    expect(body.today).toMatchObject({ totalEvents: 2, featureUses: 1, crashes: 1, uniqueUsers: 1 });
    expect(body.appRanking).toContainEqual({ app: 'constructor', count: 1 });
    expect((await call('admin', 'GET', '/api/analytics/stats')).body).toHaveLength(1);
    expect((await call('admin', 'GET', '/api/analytics/crashes')).body[0].error).toBe('boom');
  });

  it('refuses an event of an unknown type or with a non-string name', async () => {
    expect((await call('user', 'POST', '/api/analytics/event', { ...event, type: 'x' })).status).toBe(400);
    expect((await call('user', 'POST', '/api/analytics/event', { ...event, app: { a: 1 } })).status).toBe(400);
  });

  it('shows reports to admins only', async () => {
    for (const report of ['dashboard', 'stats', 'crashes']) {
      expect((await call('user', 'GET', `/api/analytics/${report}`)).status).toBe(403);
    }
  });
});

describe('/api/admin/backups', () => {
  it('creates, lists and restores a backup for an admin', async () => {
    const db = path.join(server.home, '.eoffice', 'eoffice.db');
    fs.mkdirSync(path.dirname(db), { recursive: true });
    fs.writeFileSync(db, 'version 1');

    expect((await call('admin', 'POST', '/api/admin/backups')).status).toBe(200);
    const { body } = await call('admin', 'GET', '/api/admin/backups');
    expect(body.count).toBe(1);

    fs.writeFileSync(db, 'version 2');
    const restored = await call('admin', 'POST', '/api/admin/backups/restore', { backupName: body.backups[0].name });
    expect(restored.status).toBe(200);
    expect(fs.readFileSync(db, 'utf8')).toBe('version 1');
  });

  it('answers 404 for a name that is not in the list, and 403 to a user', async () => {
    const body = { backupName: 'eoffice.db' };
    expect((await call('admin', 'POST', '/api/admin/backups/restore', body)).status).toBe(404);
    expect((await call('user', 'GET', '/api/admin/backups')).status).toBe(403);
  });
});

it('still stops cleanly, with the analytics counters saved', async () => {
  const other = await startServer(ANALYTICS_ON);
  const headers = { authorization: `Bearer ${tokenFor()}`, 'content-type': 'application/json' };
  const body = JSON.stringify({ type: 'page_view', app: 'edocs', action: 'home' });
  await request(`${other.url}/api/analytics/event`, { method: 'POST', headers, body });

  other.child.kill('SIGTERM');
  const code = await new Promise((resolve) => other.child.once('exit', resolve));
  const stats = path.join(other.home, '.eoffice', 'data', 'analytics', 'daily-stats');
  const saved = fs.existsSync(stats) ? fs.readdirSync(stats) : [];
  await other.stop();
  expect(code).toBe(0);
  expect(saved).toHaveLength(1);
}, 90_000);

it('does not serve analytics unless it is turned on', async () => {
  const other = await startServer();
  const res = await request(`${other.url}/api/analytics/stats`, { headers: { authorization: `Bearer ${tokenFor('a', 'admin')}` } });
  await other.stop('SIGKILL');
  expect(res.status).toBe(404);
}, 90_000);
