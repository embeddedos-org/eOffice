// @ts-nocheck
/** A restored database must hold the data of the backup, whatever was in the WAL. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import os from 'os';
import path from 'path';

let dir;
let db;
let backup;

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-restore-'));
  vi.stubEnv('EOFFICE_DB_PATH', path.join(dir, 'eoffice.db'));
  vi.stubEnv('EOFFICE_BACKUP_DIR', path.join(dir, 'backups'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.resetModules();
  backup = await import('../services/backup');

  db = new Database(path.join(dir, 'eoffice.db'));
  db.pragma('journal_mode = WAL');
  db.exec("CREATE TABLE notes (body TEXT); INSERT INTO notes VALUES ('from the backup')");
  db.pragma('wal_checkpoint(TRUNCATE)');
});

afterEach(() => {
  if (db.open) db.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

function notes() {
  const restored = new Database(path.join(dir, 'eoffice.db'));
  try {
    return restored.prepare('SELECT body FROM notes').pluck().all();
  } finally {
    restored.close();
  }
}

it('does not bring back changes made after the backup', () => {
  const file = backup.createBackup();
  db.exec("UPDATE notes SET body = 'changed later'"); // only in the -wal file
  expect(backup.restoreBackup(file)).toBe(true);
  expect(notes()).toEqual(['from the backup']);
});

it('is not undone when the old connection closes', () => {
  const file = backup.createBackup();
  db.exec("UPDATE notes SET body = 'changed later'");
  backup.restoreBackup(file);
  db.close(); // the server restarts, as the restore answer asks
  expect(notes()).toEqual(['from the backup']);
});
