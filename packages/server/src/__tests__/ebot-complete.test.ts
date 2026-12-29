// @ts-nocheck
/** eMail sends { prompt } to /api/ebot/complete and shows the `response` field. */
import { beforeEach, expect, it } from 'vitest';
import { aiService } from '../services/ai-service';
import { ebotRouter } from '../routes/ebot';

async function complete(body) {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; } };
  const { route } = ebotRouter.stack.find((l) => l.route?.path === '/complete');
  await route.stack.at(-1).handle({ body }, res);
  return res;
}

/** What the server sent to the AI provider. */
const sent = () => JSON.parse(fetch.mock.calls[0][1].body).messages;

beforeEach(() => {
  aiService.retryDelayMs = 0;
  fetch.mockResolvedValue({ ok: true, json: async () => ({ model: 'm', choices: [{ message: { content: 'Dear Sam' } }] }) });
});

it('passes the prompt on and returns the answer as text', async () => {
  const prompt = 'Rewrite the following email text in a formal tone.\n\nhey sam';
  const res = await complete({ prompt });
  expect(sent()).toEqual([{ role: 'user', content: prompt }]);
  expect(res.body).toMatchObject({ response: 'Dear Sam', completion: 'Dear Sam' });
});

it('still completes a text', async () => {
  const res = await complete({ text: 'Dear' });
  expect(sent()[1].content).toContain('Text to complete: Dear');
  expect(res.body).toMatchObject({ completion: 'Dear Sam' });
});

it('answers 400 when there is nothing to complete', async () => {
  expect((await complete({})).statusCode).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
