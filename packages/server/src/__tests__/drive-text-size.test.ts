// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-text-size-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

describe('drive size of text files', () => {
  it('counts bytes, and 0 after the content is cleared', async () => {
    const created = await request(app).post('/').send({ name: 'a.txt', content: 'héllo€' });
    expect(created.body.size).toBe(9);

    const edited = await request(app).put('/' + created.body.id).send({ content: '€€' });
    expect(edited.body.size).toBe(6);

    const renamed = await request(app).put('/' + created.body.id).send({ name: 'b.txt' });
    expect(renamed.body.size).toBe(6);

    const cleared = await request(app).put('/' + created.body.id).send({ content: '' });
    expect(cleared.body.size).toBe(0);
    expect((await request(app).get('/stats')).body.used).toBe(0);
  });
});
