// @ts-nocheck
/** The AI service has to retry what can recover, and only that. */
import { beforeEach, expect, it, vi } from 'vitest';

let aiService;
const ok = { ok: true, json: async () => ({ model: 'gpt', choices: [{ message: { content: 'from OpenAI' } }], usage: {} }) };
const failure = (status, body = '') => ({ ok: false, status, text: async () => body });
const callsTo = (host) => fetch.mock.calls.filter(([url]) => url.includes(host)).length;

beforeEach(async () => {
  vi.stubEnv('OPENAI_API_KEY', 'test');
  vi.resetModules();
  ({ aiService } = await import('../services/ai-service'));
  aiService.retryDelayMs = 0;
});

/** OpenAI answers with the given failure first; no local provider is running. */
function openAiFailsOnce(response) {
  let first = true;
  fetch.mockImplementation(async (url) => {
    if (!url.includes('openai')) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    if (!first) return ok;
    first = false;
    return response;
  });
}

it.each([
  ['rate limit', failure(429, 'slow down')],
  ['request timeout', failure(408)],
  ['server error', failure(503)],
  ['server error that mentions (4', failure(500, 'overloaded (4 of 4 workers busy)')],
])('retries after a %s', async (_name, response) => {
  openAiFailsOnce(response);
  expect((await aiService.chat([{ role: 'user', content: 'hi' }])).content).toBe('from OpenAI');
});

it.each([400, 401, 404])('does not repeat a request refused with %i', async (status) => {
  openAiFailsOnce(failure(status));
  expect((await aiService.chat([{ role: 'user', content: 'hi' }])).model).toBe('rule-based');
  expect(callsTo('openai')).toBe(1);
});

it('asks a local provider that is not running only once', async () => {
  openAiFailsOnce(failure(401));
  await aiService.chat([{ role: 'user', content: 'hi' }]);
  expect(callsTo('11434')).toBe(1);
  expect(callsTo('8420')).toBe(1);
});
