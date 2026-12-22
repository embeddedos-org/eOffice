// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { formsRouter } from '../routes/forms';
const USER = { id: 'forms-required-fields-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', formsRouter);

const fields = [
  { id: 'f1', type: 'text', label: 'Name', required: true },
  { id: 'f2', type: 'text', label: 'Phone' },
  { id: 'f3', type: 'text', label: 'Why', required: true, conditional: { enabled: true } },
];

describe('POST /forms/:id/submit', () => {
  it('refuses a submission without a required answer', async () => {
    const id = (await request(app).post('/').send({ title: 'Survey', fields })).body.id;
    const submit = (data) => request(app).post(`/${id}/submit`).send({ data });

    for (const data of [{}, { f1: '  ' }, { f1: null }, { f2: '1' }, ['a']]) {
      expect((await submit(data)).status).toBe(400);
    }
    expect((await submit({})).body.error).toBe('Name is required');

    for (const data of [{ f1: 'Ann' }, { Name: 'Ann' }, { f1: 0 }, { f1: false }]) {
      expect((await submit(data)).status).toBe(201);
    }
    expect((await request(app).get(`/${id}/submissions`)).body.total).toBe(4);
  });
});
