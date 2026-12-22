// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { presentationsRouter } from '../routes/presentations';
const USER = { id: 'presentations-reorder-route-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', presentationsRouter);

describe('PUT /:id/slides/reorder', () => {
  it('reaches the reorder handler', async () => {
    const pres = (await request(app).post('/').send({ title: 'Deck' })).body;
    const a = (await request(app).post(`/${pres.id}/slides`).send({ content: 'a' })).body.id;
    const b = (await request(app).post(`/${pres.id}/slides`).send({ content: 'b' })).body.id;

    const res = await request(app).put(`/${pres.id}/slides/reorder`).send({ order: [b, a] });
    expect(res.status).toBe(200);
    expect(res.body.slides.map((s) => s.id)).toEqual([b, a]);

    const edit = await request(app).put(`/${pres.id}/slides/${a}`).send({ content: 'edited' });
    expect(edit.status).toBe(200);
    expect(edit.body.content).toBe('edited');
  });
});
