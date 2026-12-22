// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { presentationsRouter } from '../routes/presentations';
const USER = { id: 'presentations-update-types-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', presentationsRouter);

describe('presentation updates', () => {
  it('refuses a title or theme that create refuses', async () => {
    const id = (await request(app).post('/').send({ title: 'Deck', theme: 'dark' })).body.id;
    for (const body of [{ title: '' }, { title: 5 }, { theme: 5 }]) {
      expect((await request(app).put('/' + id).send(body)).status).toBe(400);
    }
    const res = await request(app).put('/' + id).send({ title: 'New' });
    expect([res.body.title, res.body.theme]).toEqual(['New', 'dark']);
  });

  it('keeps the slide text when the new value is not text', async () => {
    const id = (await request(app).post('/').send({ title: 'Deck' })).body.id;
    const slide = (await request(app).post(`/${id}/slides`).send({ content: 'text' })).body.id;
    for (const body of [{ content: { a: 1 } }, { notes: null }, { layout: 3 }]) {
      expect((await request(app).put(`/${id}/slides/${slide}`).send(body)).status).toBe(400);
    }
    expect((await request(app).get('/' + id)).body.slides[0].content).toBe('text');
    expect((await request(app).put(`/${id}/slides/${slide}`).send({ content: '' })).body.content).toBe('');
  });
});
