// @ts-nocheck
/** The folder list has to carry the real message and unread counts. */
import { afterEach, expect, it } from 'vitest';
import { EmailService } from '../services/email-service';
import { startImap } from './helpers/fake-imap';

let imap;
let service;
afterEach(async () => { await service?.disconnect(); imap?.close(); });

it('returns the message and unread count of each folder', async () => {
  imap = await startImap({
    INBOX: [{ uid: 1, subject: 'a', seen: true }, { uid: 2, subject: 'b' }, { uid: 3, subject: 'c' }],
    Work: [],
  });
  service = new EmailService(imap.account);
  await service.connect();

  const counts = (await service.getFolders()).map((f) => [f.path, f.messageCount, f.unseenCount]);
  expect(counts).toEqual([['INBOX', 3, 2], ['Work', 0, 0]]);
});
