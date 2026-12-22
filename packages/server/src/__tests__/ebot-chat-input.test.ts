// @ts-nocheck
/** /api/ebot/chat has to refuse an empty question and pass the context on readably. */
import { beforeEach, expect, it } from 'vitest';
import { aiService } from '../services/ai-service';
import { ebotRouter } from '../routes/ebot';

async function chat(body) {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; } };
  const { route } = ebotRouter.stack.find((l) => l.route?.path === '/chat');
  await route.stack.at(-1).handle({ body, user: { username: 'alice' } }, res);
  return res;
}

/** What the server sent to the AI provider. */
const sent = () => JSON.parse(fetch.mock.calls[0][1].body).messages;

beforeEach(() => {
  aiService.retryDelayMs = 0;
  fetch.mockResolvedValue({ ok: true, json: async () => ({ model: 'm', choices: [{ message: { content: 'answer' } }] }) });
});

it.each([[{}], [{ message: '  ' }], [{ message: 5 }], [{ messages: [] }], [{ messages: 'hi' }]])('answers 400 for %j', async (body) => {
  expect((await chat(body)).statusCode).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

it('sends a context object as JSON', async () => {
  await chat({ message: 'What is this?', context: { app: 'esheets', cell: 'B2' } });
  expect(sent()[1].content).toBe('Context: {"app":"esheets","cell":"B2"}');
});

it('leaves a text context and a message list as they are', async () => {
  await chat({ message: 'Hi', context: 'a letter' });
  expect(sent()[1].content).toBe('Context: a letter');
  fetch.mockClear();
  const messages = [{ role: 'user', content: 'Hi' }];
  await chat({ messages });
  expect(sent()).toEqual(messages);
});
