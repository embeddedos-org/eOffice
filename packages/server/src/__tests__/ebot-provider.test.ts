// @ts-nocheck
/** Every eBot answer has to say which provider wrote it, and whether it is canned text. */
import { beforeEach, describe, expect, it } from 'vitest';
import { aiService } from '../services/ai-service';
import { ebotRouter } from '../routes/ebot';

const text = 'some text';
const ENDPOINTS = [
  ['/chat', { message: text }, 'response'],
  ['/complete', { text }, 'completion'],
  ['/summarize', { text }, 'summary'],
  ['/rewrite', { text }, 'result'],
  ['/grammar', { text }, 'corrections'],
  ['/translate', { text }, 'translation'],
  ['/formula', { description: text }, 'formula'],
  ['/slides', { topic: text }, 'slides'],
  ['/analyze', { data: text, question: text }, 'analysis'],
  ['/task-extract', { text }, 'response'],
];

async function post(path, body) {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; } };
  const { route } = ebotRouter.stack.find((l) => l.route?.path === path && l.route.methods.post);
  await route.stack.at(-1).handle({ body, user: { username: 'alice' } }, res);
  return res;
}

beforeEach(() => { aiService.retryDelayMs = 0; });

describe.each(ENDPOINTS)('POST /api/ebot%s', (path, body, field) => {
  it('names the provider that answered', async () => {
    // Ollama is the first provider when no API key is set
    fetch.mockResolvedValue({ ok: true, json: async () => ({ model: 'llama3.2', choices: [{ message: { content: 'from the model' } }] }) });
    const res = await post(path, body);
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ [field]: 'from the model', provider: 'ollama', model: 'llama3.2', fallback: false });
  });

  it('marks the canned text when no provider answers', async () => {
    fetch.mockRejectedValue(new TypeError('fetch failed'));
    const res = await post(path, body);
    expect(res.body).toMatchObject({ provider: 'rule-based', model: 'rule-based', fallback: true });
    expect(res.body[field]).toEqual(expect.any(String));
  });
});
