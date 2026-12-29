// @ts-nocheck
/** Every EMAIL_ENCRYPTION_KEY of 64 or more characters has to be usable. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

let home;
beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-email-key-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

/** Load the service as a freshly started server does. */
function start(key) {
  vi.stubEnv('EMAIL_ENCRYPTION_KEY', key);
  vi.resetModules();
  return import('../services/email-config');
}

const account = { provider: 'custom', email: 'a@example.com', password: 'secret', imapHost: 'h', imapPort: 1, smtpHost: 'h', smtpPort: 1, useTLS: true };

it.each([
  ['64 hex characters', 'ab'.repeat(32)],
  ['128 hex characters (openssl rand -hex 64)', 'ab'.repeat(64)],
  ['64 other characters', 'correct horse battery staple '.repeat(3).slice(0, 64)],
])('stores a password that survives a restart with %s', async (_name, key) => {
  const { id } = (await start(key)).addAccount(account);
  expect((await start(key)).getAccountWithPassword(id)?.password).toBe('secret');
});

it('uses a 64 character hex key as it is, so stored passwords stay readable', async () => {
  const key = 'ab'.repeat(32);
  (await start(key)).addAccount(account);
  const [stored] = JSON.parse(fs.readFileSync(path.join(home, '.eoffice', 'email-accounts.json'), 'utf8'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex'), Buffer.from(stored.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(stored.authTag, 'hex'));
  expect(decipher.update(stored.encryptedPassword, 'hex', 'utf8') + decipher.final('utf8')).toBe('secret');
});
