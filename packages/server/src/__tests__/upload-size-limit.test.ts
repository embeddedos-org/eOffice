// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'upload-size-limit-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

import { emailRouter } from '../routes/email';

describe('upload limits', () => {
  it('answers 413 with a JSON error over the size limit', async () => {
    const res = await request(app).post('/upload').attach('file', Buffer.alloc(51 * 1024 * 1024), 'big.bin');
    expect(res.status).toBe(413);
    expect(res.body.error).toBe('File too large');
  });

  it('drive: a file sent under another field name is a 400', async () => {
    const res = await request(app).post('/upload').attach('other', Buffer.from('x'), 'a.txt');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unexpected field');
  });

  it('email: more than ten attachments is a 400', async () => {
    const mail = express();
    mail.use('/', emailRouter);
    const req = request(mail).post('/messages/send');
    for (let i = 0; i < 11; i++) req.attach('attachments', Buffer.from('x'), `${i}.txt`);
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unexpected field');
  });
});
