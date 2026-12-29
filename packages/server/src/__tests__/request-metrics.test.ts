// @ts-nocheck
/** /metrics and the request log have to reflect the requests the server handles. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateMetrics, recordRequest } from '../services/metrics';
import { request, startServer, tokenFor } from './helpers/server-process';

const routeLines = (metrics) => metrics.split('\n').filter((l) => l.startsWith('eoffice_route_requests_total{'));

describe('the running server', () => {
  let server;
  beforeAll(async () => { server = await startServer(); }, 60_000);
  afterAll(async () => { await server?.stop('SIGKILL'); });

  it('counts requests in /metrics and logs them', async () => {
    const headers = { authorization: `Bearer ${tokenFor()}` };
    const res = await request(`${server.url}/api/documents`, { headers });
    expect(res.headers['x-request-id']).toBeTruthy();
    await request(`${server.url}/api/documents/no-such-id`, { headers });

    const { text } = await request(`${server.url}/metrics`);
    expect(text).toContain('eoffice_route_requests_total{route="GET /api/documents"} 2');
    expect(text).toMatch(/^eoffice_http_request_4xx_total 1$/m);
    expect(server.output()).toContain('Request completed');
  });

  it('leaves the query string out of the log', async () => {
    await request(`${server.url}/api/health?q=private-words`);
    expect(server.output()).toContain('"url":"/api/health"');
    expect(server.output()).not.toContain('private-words');
  });
});

describe('per-route counters', () => {
  it('group ids and query strings under the resource', () => {
    recordRequest('GET', '/api/notes/id-1', 200, 1);
    recordRequest('GET', '/api/notes/id-2?tag=a', 200, 1);
    recordRequest('GET', '/api/notes?search=b', 200, 1);
    expect(routeLines(generateMetrics())).toEqual(['eoffice_route_requests_total{route="GET /api/notes"} 3']);
  });

  it('stay bounded when clients request made-up paths', () => {
    for (let i = 0; i < 1000; i++) recordRequest('GET', `/scan-${i}`, 404, 1);
    expect(routeLines(generateMetrics())[0]).toMatch(/route="other"} \d{3}$/);
  });
});
