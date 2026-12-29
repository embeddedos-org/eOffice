// @ts-nocheck
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { driveRouter } from '../routes/drive';
const USER = { id: 'drive-restore-orphan-' + Date.now(), username: 'alice', email: 'alice@example.com', role: 'user' };

const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.user = USER; next(); });
app.use('/', driveRouter);

const add = async (body) => (await request(app).post('/').send(body)).body.id;

async function restoreFrom(removeFolder) {
  const folder = await add({ name: 'docs', type: 'folder' });
  const file = await add({ name: 'a.txt', content: 'x', parentId: folder });
  await request(app).delete('/' + file);
  if (removeFolder) await request(app).delete(`/${folder}${removeFolder}`);
  const res = await request(app).post(`/${file}/restore`);
  expect(res.body.deleted).toBe(false);
  return { folder, parentId: res.body.parentId };
}

describe('POST /:id/restore', () => {
  it('goes to the root when the folder was removed or is in the trash', async () => {
    expect((await restoreFrom('/permanent')).parentId).toBeNull();
    expect((await restoreFrom('/')).parentId).toBeNull();
  });

  it('goes back to a folder that still exists', async () => {
    const { folder, parentId } = await restoreFrom(null);
    expect(parentId).toBe(folder);
  });
});
