// @ts-nocheck
import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { FileStore } from '../storage/store';
import { notesRouter } from '../routes/notes';
import { trackCrash } from '../services/analytics';

/** Make every write stop after a few bytes, as a full disk does. */
function fillDisk() {
  const write = fs.writeFileSync;
  vi.spyOn(fs, 'writeFileSync').mockImplementation((file, data) => {
    write(file, String(data).slice(0, 5));
    throw new Error('ENOSPC: no space left on device');
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
}

afterEach(() => vi.restoreAllMocks());

describe('FileStore.set() when the write fails', () => {
  it('throws and keeps the previous version', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filestore-'));
    const store = new FileStore(dir);
    store.set('a', { text: 'old' });
    fillDisk();
    expect(() => store.set('a', { text: 'new' })).toThrow('ENOSPC');
    expect(store.get('a')).toEqual({ text: 'old' });
    expect(fs.readdirSync(dir)).toEqual(['a.json']);
    fs.rmSync(dir, { recursive: true });
  });

  it('makes the API answer 500 instead of 201', async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { id: 'full-disk' }; next(); });
    app.use('/', notesRouter);
    fillDisk();
    expect((await request(app).post('/').send({ title: 'Note' })).status).toBe(500);
  });

  it('does not make analytics throw', () => {
    fillDisk();
    expect(() => trackCrash({ app: 'edocs', error: 'x' })).not.toThrow();
  });
});
