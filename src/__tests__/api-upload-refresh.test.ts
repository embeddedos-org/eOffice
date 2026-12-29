/**
 * An upload with an expired token must renew the token and send the file again,
 * as apiClient does for other requests.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiUpload, getToken, setAuth } from '../../apps/shared/config';

const USER = { id: 'u1', username: 'ann', email: 'ann@example.com', role: 'user' };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const expired = () => json(403, { error: 'Invalid or expired token' });
const refreshed = () => json(200, { token: 'new-token' });

describe('apiUpload with an expired token', () => {
  beforeEach(() => setAuth('old-token', 'refresh-token', USER));

  /** Answers like the server: only "new-token" and the refresh token are valid. */
  const serve = (refresh: () => Response) =>
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (String(url).endsWith('/api/auth/refresh')) return refresh();
      const { Authorization } = init?.headers as Record<string, string>;
      if (Authorization !== 'Bearer new-token') return expired();
      return String(url).endsWith('/upload') ? json(201, { id: 'f1' }) : json(200, USER);
    });

  it('renews the token and sends the file again', async () => {
    serve(refreshed);
    const form = new FormData();
    form.append('file', new File(['hello'], 'hello.txt'));

    await expect(apiUpload('/api/drive/upload', form)).resolves.toEqual({ id: 'f1' });
    expect(getToken()).toBe('new-token');
    expect(vi.mocked(fetch).mock.lastCall?.[1]?.body).toBe(form);
  });

  it('ends the session when the token cannot be renewed', async () => {
    serve(expired);
    await expect(apiUpload('/api/drive/upload', new FormData())).rejects.toThrow('Authentication expired');
    expect(getToken()).toBeNull();
  });
});
