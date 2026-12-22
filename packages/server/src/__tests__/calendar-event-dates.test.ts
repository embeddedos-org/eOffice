// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { emailRouter } from '../routes/email';
const USER = { id: 'calendar-event-dates-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', emailRouter);

describe('POST /events', () => {
  const add = (body) => request(app).post('/events').send({ title: 'Meeting', ...body });

  it('refuses dates that cannot be shown', async () => {
    expect((await add({ start: 'not a date' })).status).toBe(400);
    expect((await add({ start: '2026-02-02', end: 'later' })).status).toBe(400);
    expect((await add({ start: '2026-02-02T10:00:00', end: '2026-02-02T09:00:00' })).status).toBe(400);
    expect((await request(app).get('/events')).body.total).toBe(0);
  });

  it('accepts an event with and without an end', async () => {
    expect((await add({ start: '2026-02-02T10:00:00', end: '2026-02-02T11:00:00' })).status).toBe(201);
    expect((await add({ start: '2026-02-02', end: '2026-02-02' })).status).toBe(201);
    expect((await add({ start: '2026-02-02' })).body.end).toBeNull();
  });
});
