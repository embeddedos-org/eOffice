// @ts-nocheck
/** Behind a reverse proxy, each client needs a rate limit of its own. */
import { afterEach, expect, it } from 'vitest';
import { request, startServer } from './helpers/server-process';

let server;
afterEach(async () => { await server?.stop('SIGKILL'); });

const remainingFor = async (client) => {
  const res = await request(`${server.url}/api/ready`, { headers: { 'x-forwarded-for': client } });
  return Number(res.headers['x-ratelimit-remaining']);
};

it('counts clients behind a proxy on the same machine separately', async () => {
  server = await startServer();
  expect(await remainingFor('198.51.100.1')).toBe(99);
  expect(await remainingFor('198.51.100.1')).toBe(98);
  expect(await remainingFor('198.51.100.2')).toBe(99);
}, 90_000);

it('uses only the address added by the trusted proxy', async () => {
  server = await startServer();
  // The client sent the first address itself, nginx appended the second
  expect(await remainingFor('203.0.113.7, 198.51.100.1')).toBe(99);
  expect(await remainingFor('203.0.113.8, 198.51.100.1')).toBe(98);
}, 90_000);

it('does not trust the header from an address outside TRUST_PROXY', async () => {
  server = await startServer({ TRUST_PROXY: '192.0.2.1' });
  await remainingFor('198.51.100.1');
  const before = await remainingFor('198.51.100.1');
  expect(await remainingFor('198.51.100.2')).toBe(before - 1);
}, 90_000);
