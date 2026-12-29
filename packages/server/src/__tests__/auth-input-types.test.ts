// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { usersRouter } from '../routes/users';

const app = express();
app.use(express.json());
app.use('/', usersRouter);

describe('password type', () => {
  it('register answers 400 for a numeric password', async () => {
    const res = await request(app).post('/register').send({ username: 'bobby', email: 'b@example.com', password: 12345678 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('password must be a string');
  });

  it('login answers 400 for a numeric password', async () => {
    const res = await request(app).post('/login').send({ username: 'bobby', password: 12345678 });
    expect(res.status).toBe(400);
  });
});
