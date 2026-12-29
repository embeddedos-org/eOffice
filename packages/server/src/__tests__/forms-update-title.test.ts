// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { formsRouter } from '../routes/forms';
const USER = { id: 'forms-update-title-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', formsRouter);

describe('PUT /forms/:id title', () => {
  it('refuses a title that create refuses', async () => {
    const id = (await request(app).post('/').send({ title: 'Survey' })).body.id;
    for (const title of ['', 5, 'x'.repeat(501)]) {
      expect((await request(app).put('/' + id).send({ title })).status).toBe(400);
    }
    expect((await request(app).get('/' + id)).body.title).toBe('Survey');
    expect((await request(app).put('/' + id).send({ title: 'New' })).body.title).toBe('New');
  });
});
