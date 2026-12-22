// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { versionsRouter } from '../routes/versions';
const USER = { id: 'version-numbers-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', versionsRouter);

describe('version numbers', () => {
  it('start at 1 for each user', async () => {
    const other = express();
    other.use(express.json());
    other.use((req, _res, next) => { req.user = { ...USER, id: 'other-' + USER.id }; next(); });
    other.use('/', versionsRouter);

    const url = '/document/' + USER.id;
    await request(other).post(url).send({ message: 'theirs' });
    const first = await request(app).post(url).send({ message: 'one' });
    const second = await request(app).post(url).send({ message: 'two' });
    expect([first.body.number, second.body.number]).toEqual([1, 2]);
  });
});
