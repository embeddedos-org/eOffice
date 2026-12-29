// @ts-nocheck
/** A dropped IMAP connection must not stop the server or break the account. */
import { afterEach, expect, it, vi } from 'vitest';
import { startImap } from './helpers/fake-imap';

const config = vi.hoisted(() => ({ account: null }));
vi.mock('../services/email-config', () => ({
  addAccount: vi.fn(), getAccounts: () => [], removeAccount: vi.fn(),
  getAccountWithPassword: () => config.account,
}));
import { emailRouter } from '../routes/email';

let imap;
afterEach(() => { imap?.close(); vi.restoreAllMocks(); });

async function getFolders() {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; } };
  const { route } = emailRouter.stack.find((l) => l.route?.path === '/folders' && l.route.methods.get);
  await route.stack.at(-1).handle({ query: { accountId: 'a1' } }, res);
  return res;
}

it('reconnects after the mail server drops the connection', async () => {
  const uncaught = vi.fn();
  const previous = process.listeners('uncaughtException');
  process.removeAllListeners('uncaughtException');
  process.on('uncaughtException', uncaught);
  vi.spyOn(console, 'error').mockImplementation(() => {});

  try {
    imap = await startImap({ INBOX: [] });
    config.account = imap.account;
    expect((await getFolders()).statusCode).toBe(200);

    imap.dropConnections();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const res = await getFolders();

    expect(uncaught).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.body.folders).toHaveLength(1);
    expect(imap.state.logins).toBe(2);
  } finally {
    process.removeAllListeners('uncaughtException');
    previous.forEach((listener) => process.on('uncaughtException', listener));
  }
});
