// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-rename-name-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

describe('PUT /:id name', () => {
  it('refuses a name that create refuses', async () => {
    const id = (await request(app).post('/').send({ name: 'a.txt' })).body.id;
    for (const name of ['', 5, null, 'x'.repeat(501)]) {
      expect((await request(app).put('/' + id).send({ name })).status).toBe(400);
    }
    expect((await request(app).get('/' + id)).body.name).toBe('a.txt');
    expect((await request(app).get('/search?q=a')).status).toBe(200);
  });

  it('still renames, and updates without a name', async () => {
    const id = (await request(app).post('/').send({ name: 'a.txt' })).body.id;
    expect((await request(app).put('/' + id).send({ name: 'b.txt' })).body.name).toBe('b.txt');
    expect((await request(app).put('/' + id).send({ content: 'x' })).body.name).toBe('b.txt');
  });
});
