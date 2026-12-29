// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-empty-download-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

describe('GET /download/:id for an empty file', () => {
  it('returns an empty body, not 404', async () => {
    const file = (await request(app).post('/').send({ name: 'empty.txt' })).body;
    const res = await request(app).get('/download/' + file.id);
    expect(res.status).toBe(200);
    expect(res.headers['content-length']).toBe('0');
  });

  it('still answers 404 for a folder', async () => {
    const folder = (await request(app).post('/').send({ name: 'docs', type: 'folder' })).body;
    expect((await request(app).get('/download/' + folder.id)).status).toBe(404);
  });
});
