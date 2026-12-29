// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-folder-delete-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

import fs from 'fs';

const add = async (body) => (await request(app).post('/').send(body)).body.id;
const names = async (path) => (await request(app).get(path)).body.files.map((f) => f.name).sort();

describe('deleting a folder', () => {
  it('trashes, restores and removes what is inside', async () => {
    const folder = await add({ name: 'docs', type: 'folder' });
    const sub = await add({ name: 'sub', type: 'folder', parentId: folder });
    await add({ name: 'inner.txt', content: 'abc', parentId: sub });
    const old = await add({ name: 'old.txt', content: 'x', parentId: folder });
    const upload = await request(app).post('/upload').field('parentId', folder).attach('file', Buffer.from('up'), 'up.bin');
    await request(app).delete('/' + old);

    await request(app).delete('/' + folder);
    expect(await names('/')).toEqual([]);
    expect(await names('/search?q=inner')).toEqual([]);
    expect((await request(app).get('/stats')).body.used).toBe(0);
    expect(await names('/trash')).toEqual(['docs', 'old.txt']);

    await request(app).post(`/${folder}/restore`);
    expect(await names('/')).toEqual(['docs', 'inner.txt', 'sub', 'up.bin']);
    expect(await names('/trash')).toEqual(['old.txt']);

    await request(app).delete('/' + folder);
    await request(app).delete(`/${folder}/permanent`);
    expect(await names('/?includeDeleted=true')).toEqual(['old.txt']);
    expect(fs.existsSync(upload.body.filePath)).toBe(false);
  });
});
