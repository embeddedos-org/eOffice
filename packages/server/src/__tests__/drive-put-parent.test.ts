// @ts-nocheck
/**
 * PUT /drive/:id must check the new parentId: it must be an existing folder
 * owned by the caller, and a folder may not be moved into itself or a subfolder.
 */
import { describe, it, expect } from 'vitest';
import express from 'express';
import { driveRouter } from '../routes/drive';

const USER = { id: 'put-parent-user-' + Date.now(), username: 'carol', email: 'carol@drive.com', role: 'user' };
const OTHER = { id: 'put-parent-other-' + Date.now(), username: 'dave', email: 'dave@drive.com', role: 'user' };

function mockReq(overrides: Record<string, unknown> = {}, user = USER) {
  return { params: {}, query: {}, body: {}, user, ...overrides } as unknown as express.Request;
}

function mockRes() {
  const res: Record<string, unknown> = {};
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (data: unknown) => { res.body = data; return res; };
  res.statusCode = 200;
  return res as unknown as express.Response & { body: any; statusCode: number };
}

function findHandler(router: any, method: string, path: string) {
  for (const layer of router.stack) {
    if (layer.route?.path === path && layer.route?.methods?.[method]) {
      return layer.route.stack[layer.route.stack.length - 1].handle;
    }
  }
  throw new Error(`No handler for ${method.toUpperCase()} ${path} in router`);
}

const create = findHandler(driveRouter, 'post', '/');
const update = findHandler(driveRouter, 'put', '/:id');

function makeItem(body: Record<string, unknown>, user = USER) {
  const res = mockRes();
  create(mockReq({ body }, user), res);
  expect(res.statusCode).toBe(201);
  return res.body as { id: string };
}

function move(id: string, parentId: string | null, user = USER) {
  const res = mockRes();
  update(mockReq({ params: { id }, body: { parentId } }, user), res);
  return res;
}

describe('PUT /drive/:id parentId checks', () => {
  it('moves a file into a folder the caller owns', () => {
    const folder = makeItem({ name: 'docs', type: 'folder' });
    const file = makeItem({ name: 'a.txt' });
    const res = move(file.id, folder.id);
    expect(res.statusCode).toBe(200);
    expect(res.body.parentId).toBe(folder.id);
  });

  it('allows moving to the root with null', () => {
    const folder = makeItem({ name: 'root-test', type: 'folder' });
    const file = makeItem({ name: 'b.txt', parentId: folder.id });
    const res = move(file.id, null);
    expect(res.statusCode).toBe(200);
    expect(res.body.parentId).toBeNull();
  });

  it('rejects a parent that does not exist', () => {
    const file = makeItem({ name: 'c.txt' });
    const res = move(file.id, 'no-such-folder');
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Parent folder not found');
  });

  it('rejects a parent that is a file, not a folder', () => {
    const notFolder = makeItem({ name: 'not-a-folder.txt' });
    const file = makeItem({ name: 'd.txt' });
    const res = move(file.id, notFolder.id);
    expect(res.statusCode).toBe(400);
  });

  it("rejects a parent owned by another user", () => {
    const theirs = makeItem({ name: 'theirs', type: 'folder' }, OTHER);
    const file = makeItem({ name: 'e.txt' });
    const res = move(file.id, theirs.id);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Parent folder not found');
  });

  it('rejects moving a folder into itself', () => {
    const folder = makeItem({ name: 'self', type: 'folder' });
    const res = move(folder.id, folder.id);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/cannot be moved/);
  });

  it('rejects moving a folder into its own subfolder', () => {
    const parent = makeItem({ name: 'outer', type: 'folder' });
    const child = makeItem({ name: 'inner', type: 'folder', parentId: parent.id });
    const grandchild = makeItem({ name: 'deepest', type: 'folder', parentId: child.id });
    const res = move(parent.id, grandchild.id);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/cannot be moved/);
  });
});
