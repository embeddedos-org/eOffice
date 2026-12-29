// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { databasesRouter } from '../routes/databases';
const USER = { id: 'database-row-arrays-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', databasesRouter);

describe('database rows', () => {
  it('must be objects keyed by column', async () => {
    const id = (await request(app).post('/tables').send({ name: 't', columns: [{ name: 'a', type: 'text' }] })).body.id;
    const rows = `/tables/${id}/rows`;
    expect((await request(app).post(rows).send({ row: { a: 1 } })).status).toBe(201);

    expect((await request(app).post(rows).send({ row: [1, 2] })).status).toBe(400);
    expect((await request(app).post(rows).send([{ a: 1 }, { a: 2 }])).status).toBe(400);
    expect((await request(app).put(rows + '/0').send({ row: [1] })).status).toBe(400);
    expect((await request(app).get('/tables/' + id)).body.rows).toEqual([{ a: 1 }]);
  });
});
