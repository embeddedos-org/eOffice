// @ts-nocheck
/** Paging through a mail folder has to end. */
import { afterEach, expect, it } from 'vitest';
import { EmailService } from '../services/email-service';
import { startImap } from './helpers/fake-imap';

let imap;
let service;
afterEach(async () => { await service?.disconnect(); imap?.close(); });

it('returns each message once and an empty page after the last one', async () => {
  imap = await startImap({ INBOX: [1, 2, 3, 4].map((uid) => ({ uid, subject: `mail ${uid}` })) });
  service = new EmailService(imap.account);
  await service.connect();

  const pages = [];
  for (const page of [1, 2, 3, 4]) {
    const { messages, total } = await service.getMessages('INBOX', page, 2);
    expect(total).toBe(4);
    pages.push(messages.map((m) => m.uid));
  }
  expect(pages).toEqual([[4, 3], [2, 1], [], []]);
});
