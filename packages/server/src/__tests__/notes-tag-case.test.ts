// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { notesRouter } from '../routes/notes';
const USER = { id: 'notes-tag-case-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', notesRouter);

describe('GET /notes?tag=', () => {
  it('ignores case and still matches the whole tag', async () => {
    await request(app).post('/').send({ title: 'a', tags: ['Work'] });
    await request(app).post('/').send({ title: 'b', tags: ['work'] });
    await request(app).post('/').send({ title: 'c', tags: ['homework'] });
    const res = await request(app).get('/?tag=work');
    expect(res.body.notes.map((n) => n.title).sort()).toEqual(['a', 'b']);
  });
});
