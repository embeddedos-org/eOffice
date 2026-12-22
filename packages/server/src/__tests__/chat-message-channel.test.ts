// @ts-nocheck
/**
 * A chat client keeps one socket while it moves between channels, so every
 * broadcast message has to say which channel it belongs to.
 */
import { afterEach, describe, expect, it } from 'vitest';
import http from 'http';
import WebSocket from 'ws';
import { createToken } from '../middleware/auth';
import { setupChat } from '../services/chat';

let server;
let ws;
afterEach(() => { ws?.terminate(); server?.close(); });

describe('chat messages', () => {
  it('name the channel they were sent in, also after a switch', async () => {
    server = http.createServer();
    setupChat(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const token = createToken({ id: 'u1', username: 'alice' });
    ws = new WebSocket(`ws://127.0.0.1:${server.address().port}/ws/chat?token=${token}`);

    const received = [];
    const done = new Promise((resolve) => {
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'joined') {
          ws.send(JSON.stringify({ type: 'message', content: 'one' }));
          ws.send(JSON.stringify({ type: 'switch-channel', channelId: 'design' }));
          ws.send(JSON.stringify({ type: 'message', content: 'two' }));
        }
        if (msg.type === 'message') received.push([msg.content, msg.channelId]);
        if (received.length === 2) resolve();
      });
    });
    ws.on('open', () => ws.send(JSON.stringify({ type: 'join', userId: 'u1', userName: 'alice', channelId: 'general' })));

    await done;
    expect(received).toEqual([['one', 'general'], ['two', 'design']]);
  });
});
