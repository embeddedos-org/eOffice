// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'upload-utf8-names-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

describe('uploaded file names', () => {
  it.each(['résumé.txt', 'отчёт.txt', '予算.txt', 'plain.txt'])('keeps %s', async (name) => {
    const res = await request(app).post('/upload').attach('file', Buffer.from('x'), name);
    expect(res.status).toBe(201);
    expect(res.body.name).toBe(name);
    await request(app).delete(`/${res.body.id}/permanent`);
  });

  it('leaves a name alone when it is not UTF-8 read as Latin-1', async () => {
    // filename*= is already decoded by the parser, so this arrives as real text.
    const res = await request(app).post('/upload')
      .set('Content-Type', 'multipart/form-data; boundary=b')
      .send("--b\r\nContent-Disposition: form-data; name=\"file\"; filename*=utf-8''%C3%A9.txt\r\nContent-Type: text/plain\r\n\r\nx\r\n--b--\r\n");
    expect(res.body.name).toBe('é.txt');
    await request(app).delete(`/${res.body.id}/permanent`);
  });
});
