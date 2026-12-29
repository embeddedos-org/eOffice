// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-create-parent-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

import fs from 'fs';
import os from 'os';
import path from 'path';

const add = (body) => request(app).post('/').send(body);
const upload = (parentId) => request(app).post('/upload').field('parentId', parentId).attach('file', Buffer.from('x'), 'a.txt');

describe('parent folder of a new drive file', () => {
  it('accepts the root and an existing folder', async () => {
    const folder = (await add({ name: 'docs', type: 'folder', parentId: null })).body.id;
    expect((await add({ name: 'a.txt', parentId: folder })).status).toBe(201);
    const up = await upload(folder);
    expect(up.status).toBe(201);
    await request(app).delete(`/${up.body.id}/permanent`);
  });

  it('refuses a missing folder, a file and a trashed folder', async () => {
    const file = (await add({ name: 'a.txt' })).body.id;
    const trashed = (await add({ name: 'old', type: 'folder' })).body.id;
    await request(app).delete('/' + trashed);
    for (const parentId of ['ghost', file, trashed]) {
      expect((await add({ name: 'b.txt', parentId })).status).toBe(400);
    }
  });

  it('does not keep the uploaded file when the folder is refused', async () => {
    expect((await upload('ghost')).status).toBe(400);
    const dir = path.join(os.homedir(), '.eoffice', 'uploads', USER.id);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});
