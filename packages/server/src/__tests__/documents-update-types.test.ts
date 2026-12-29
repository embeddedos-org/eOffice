// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { documentsRouter } from '../routes/documents';
const USER = { id: 'documents-update-types-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', documentsRouter);

describe('PUT /documents/:id', () => {
  it('keeps the text when the new content or tags have the wrong type', async () => {
    const id = (await request(app).post('/').send({ title: 'Plan', content: 'text', app_id: 'edocs', tags: ['a'] })).body.id;
    expect((await request(app).put('/' + id).send({ content: { x: 1 } })).status).toBe(400);
    expect((await request(app).put('/' + id).send({ tags: 'abc' })).status).toBe(400);

    const doc = (await request(app).get('/' + id)).body;
    expect(doc.content).toBe('text');
    expect(doc.tags).toEqual(['a']);
  });

  it('still saves valid updates, including empty content', async () => {
    const id = (await request(app).post('/').send({ title: 'Plan', content: 'text', app_id: 'edocs' })).body.id;
    const res = await request(app).put('/' + id).send({ content: '', tags: ['b'] });
    expect(res.status).toBe(200);
    expect(res.body.content).toBe('');
    expect(res.body.tags).toEqual(['b']);
  });
});
