// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { notesRouter } from '../routes/notes';
const USER = { id: 'notes-update-validation-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', notesRouter);

describe('PUT /notes/:id', () => {
  it('refuses a title or content of the wrong type, so search keeps working', async () => {
    const id = (await request(app).post('/').send({ title: 'Plan', content: 'text' })).body.id;
    for (const body of [{ title: 5 }, { title: '' }, { content: 7 }, { title: 'x'.repeat(501) }]) {
      expect((await request(app).put('/' + id).send(body)).status).toBe(400);
    }
    const found = await request(app).get('/?search=plan');
    expect(found.status).toBe(200);
    expect(found.body.total).toBe(1);
  });

  it('filters tags the way create does, and still saves valid updates', async () => {
    const id = (await request(app).post('/').send({ title: 'Plan' })).body.id;
    const res = await request(app).put('/' + id).send({ title: 'New', content: '', tags: ['ok', 1, null] });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('New');
    expect(res.body.tags).toEqual(['ok']);
  });
});
