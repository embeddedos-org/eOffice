// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { tasksRouter } from '../routes/tasks';
const USER = { id: 'tasks-create-column-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', tasksRouter);

describe('column of a new task', () => {
  it('refuses a column the board does not have', async () => {
    const board = (await request(app).post('/boards').send({ title: 'Work' })).body.id;
    const add = (body) => request(app).post(`/boards/${board}/tasks`).send(body);
    expect((await add({ title: 'a', column: 'Nowhere' })).status).toBe(400);
    expect((await add({ title: 'a', column: 'Done' })).body.column).toBe('Done');
    expect((await add({ title: 'a' })).body.column).toBe('To Do');
  });

  it('gives a board without usable columns the default ones', async () => {
    const board = (await request(app).post('/boards').send({ title: 'Work', columns: [] })).body;
    expect(board.columns).toEqual(['To Do', 'In Progress', 'Done']);
    const task = await request(app).post(`/boards/${board.id}/tasks`).send({ title: 'a' });
    expect(task.body.column).toBe('To Do');
  });
});
