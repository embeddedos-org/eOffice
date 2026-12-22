// @ts-nocheck
/** API clients parse every answer as JSON, so errors have to be JSON too. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { request, startServer, tokenFor } from './helpers/server-process';

let server;
beforeAll(async () => { server = await startServer(); }, 60_000);
afterAll(async () => { await server?.stop('SIGKILL'); });

const auth = { authorization: `Bearer ${tokenFor()}` };
const json = { ...auth, 'content-type': 'application/json' };
const upload = (field, size) => ({
  method: 'POST',
  headers: { ...auth, 'content-type': 'multipart/form-data; boundary=x' },
  body: `--x\r\nContent-Disposition: form-data; name="${field}"; filename="a.txt"\r\n\r\n${'a'.repeat(size)}\r\n--x--\r\n`,
});

it.each([
  ['a malformed body', '/api/documents', { method: 'POST', headers: json, body: '{"title":' }, 400, 'Request body is not valid JSON'],
  ['a body over the limit', '/api/documents', { method: 'POST', headers: json, body: JSON.stringify({ a: 'x'.repeat(11 * 1024 * 1024) }) }, 413, 'request entity too large'],
  ['a foreign origin', '/api/health', { headers: { origin: 'https://other.example' } }, 403, 'Not allowed by CORS'],
  ['an unknown path', '/api/nope', { headers: auth }, 404, 'Not found'],
  ['an upload in the wrong field', '/api/drive/upload', upload('wrong', 10), 400, 'Unexpected field'],
  ['an upload over the limit', '/api/drive/upload', upload('file', 51 * 1024 * 1024), 413, 'File too large'],
])('answers %s with a JSON error', async (_name, path, options, status, error) => {
  const res = await request(server.url + path, options);
  expect(res.status).toBe(status);
  expect(res.headers['content-type']).toContain('application/json');
  expect(JSON.parse(res.text)).toEqual({ error });
});
