// @ts-nocheck
/**
 * An empty document room is kept for five minutes. That timer must not keep the
 * process running, or every shutdown with an open document ends in the forced
 * exit after ten seconds.
 */
import { afterEach, expect, it, vi } from 'vitest';
import http from 'http';
import WebSocket from 'ws';
import { createToken } from '../middleware/auth';
import { setupCollaboration } from '../services/collaboration';

const ROOM_TTL = 300_000;
let server;
afterEach(() => { vi.restoreAllMocks(); server?.close(); });

it('does not keep the process alive for an empty room', async () => {
  const timers = vi.spyOn(globalThis, 'setTimeout');
  server = http.createServer();
  setupCollaboration(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const token = createToken({ id: 'u1', username: 'alice' });
  const ws = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws/collab?token=${token}`);
  ws.on('open', () => ws.send(JSON.stringify({ type: 'join', docId: 'd1' })));
  await new Promise((resolve) => ws.on('message', resolve));
  ws.close();

  const roomTimer = await vi.waitFor(() => {
    const index = timers.mock.calls.findIndex(([, delay]) => delay === ROOM_TTL);
    expect(index).toBeGreaterThanOrEqual(0);
    return timers.mock.results[index].value;
  });
  expect(roomTimer.hasRef()).toBe(false);
  clearTimeout(roomTimer);
});
