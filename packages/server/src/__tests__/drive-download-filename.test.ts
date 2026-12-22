// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-download-filename-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

async function download(name) {
  const file = (await request(app).post('/').send({ name, content: 'text' })).body;
  return request(app).get('/download/' + file.id);
}

describe('GET /download/:id file name', () => {
  it('downloads a file whose name is not Latin', async () => {
    const res = await download('отчёт.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain("filename*=UTF-8''" + encodeURIComponent('отчёт.txt'));
    expect(res.headers['content-type']).toContain('application/octet-stream');
  });

  it('escapes a quote in the name', async () => {
    const res = await download('a"b.txt');
    expect(res.headers['content-disposition']).toBe('attachment; filename="a\\"b.txt"');
  });
});
