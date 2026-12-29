// @ts-nocheck
/** A mistyped backup setting must not delete backups or run them non-stop. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

let dir;

async function load(env) {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return import('../services/backup');
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-backup-'));
  fs.writeFileSync(path.join(dir, 'eoffice.db'), 'data');
  vi.stubEnv('EOFFICE_DB_PATH', path.join(dir, 'eoffice.db'));
  vi.stubEnv('EOFFICE_BACKUP_DIR', path.join(dir, 'backups'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('EOFFICE_MAX_BACKUPS', () => {
  it.each(['all', '0', '-1'])('keeps the new backup when set to "%s"', async (value) => {
    const backup = await load({ EOFFICE_MAX_BACKUPS: value });
    expect(backup.createBackup()).toBeTruthy();
    expect(backup.listBackups()).toHaveLength(1);
  });

  it('still limits the number of backups', async () => {
    const backup = await load({ EOFFICE_MAX_BACKUPS: '2' });
    for (const n of [1, 2, 3]) {
      fs.mkdirSync(path.join(dir, 'backups'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'backups', `eoffice-backup-${n}.db`), 'old');
    }
    backup.createBackup();
    expect(backup.listBackups()).toHaveLength(2);
  });
});

describe('EOFFICE_BACKUP_INTERVAL_HOURS', () => {
  it.each([['daily', 24], ['0', 24], ['720', 24], ['12', 12]])('"%s" backs up every %i hours', async (value, hours) => {
    const interval = vi.spyOn(globalThis, 'setInterval').mockReturnValue(0);
    const backup = await load({ EOFFICE_BACKUP_INTERVAL_HOURS: value });
    backup.startAutoBackup();
    expect(interval).toHaveBeenCalledWith(expect.any(Function), hours * 3600000);
  });
});
