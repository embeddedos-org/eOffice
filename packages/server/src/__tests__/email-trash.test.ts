// @ts-nocheck
/** Deleting or moving a mail has to work on servers other than Gmail. */
import { afterEach, describe, expect, it } from 'vitest';
import { EmailService } from '../services/email-service';
import { startImap } from './helpers/fake-imap';

let imap;
let service;
afterEach(async () => { await service?.disconnect(); imap?.close(); });

async function connect(folders, specialUse) {
  imap = await startImap({ INBOX: [{ uid: 5, subject: 'hello' }], ...folders }, specialUse);
  service = new EmailService(imap.account);
  await service.connect();
}

const uids = (folder) => imap.state.folders[folder].map((m) => m.uid);

describe('moveToTrash', () => {
  it('uses the folder the server marks as trash', async () => {
    await connect({ 'Deleted Items': [], Trash: [] }, { 'Deleted Items': '\\Trash' });
    await service.moveToTrash('INBOX', 5);
    expect(uids('INBOX')).toEqual([]);
    expect(uids('Deleted Items')).toEqual([5]);
  });

  it.each(['Trash', '[Gmail]/Trash'])('falls back to a folder named %s', async (name) => {
    await connect({ [name]: [] });
    await service.moveToTrash('INBOX', 5);
    expect(uids(name)).toEqual([5]);
  });

  it('flags the message as deleted when there is no trash folder', async () => {
    await connect({});
    await service.moveToTrash('INBOX', 5);
    expect(imap.state.flagged).toEqual([[5, '(\\Deleted)']]);
  });
});

describe('moveMessage', () => {
  it('moves the message', async () => {
    await connect({ Work: [] });
    await service.moveMessage(5, 'INBOX', 'Work');
    expect(uids('Work')).toEqual([5]);
  });

  it('fails when the server refuses the move', async () => {
    await connect({});
    await expect(service.moveMessage(5, 'INBOX', 'Missing')).rejects.toThrow('Could not move message to Missing');
  });
});
