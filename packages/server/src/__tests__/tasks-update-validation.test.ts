// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { tasksRouter } from '../routes/tasks';
const USER = { id: 'tasks-update-validation-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', tasksRouter);

describe('PUT /boards/:id/tasks/:taskId', () => {
  it('refuses values that would hide or blank the task', async () => {
    const board = (await request(app).post('/boards').send({ title: 'Work' })).body.id;
    const task = (await request(app).post(`/boards/${board}/tasks`).send({ title: 'Call' })).body.id;
    const put = (body) => request(app).put(`/boards/${board}/tasks/${task}`).send(body);

    for (const body of [{ title: '' }, { title: 5 }, { priority: 'zzz' }, { column: 'Nope' }]) {
      expect((await put(body)).status).toBe(400);
    }
    const saved = (await request(app).get('/boards/' + board)).body.tasks[0];
    expect([saved.title, saved.priority, saved.column]).toEqual(['Call', 'medium', 'To Do']);

    const ok = await put({ column: 'Done', priority: 'high', assignee: null });
    expect(ok.status).toBe(200);
    expect([ok.body.column, ok.body.priority]).toEqual(['Done', 'high']);
  });
});
