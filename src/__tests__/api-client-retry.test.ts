/**
 * apiClient refreshes an expired token and repeats the request. The answer to
 * the repeated request must be handled like any other, not end the session.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient, getToken, setAuth } from '../../apps/shared/config';

const USER = { id: 'u1', username: 'ann', email: 'ann@example.com', role: 'user' };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const expired = () => json(403, { error: 'Invalid or expired token' });
const refreshed = () => json(200, { token: 'new-token' });

describe('apiClient: the request repeated after a token refresh', () => {
  const onExpired = vi.fn();
  window.addEventListener('eoffice-auth-expired', onExpired);

  beforeEach(() => setAuth('old-token', 'refresh-token', USER));

  const answer = (retry: Response) =>
    vi.mocked(fetch)
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(refreshed())
      .mockResolvedValueOnce(retry);

  it('returns nothing for 204 No Content and stays signed in', async () => {
    answer(new Response(null, { status: 204 }));
    await expect(apiClient('/api/drive/1', { method: 'DELETE' })).resolves.toBeUndefined();
    expect(getToken()).toBe('new-token');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('reports the server error and stays signed in', async () => {
    answer(json(404, { error: 'File not found' }));
    await expect(apiClient('/api/drive/1')).rejects.toThrow('File not found');
    expect(getToken()).toBe('new-token');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('returns the data of a successful request', async () => {
    answer(json(200, { ok: true }));
    await expect(apiClient('/api/drive')).resolves.toEqual({ ok: true });
    expect(vi.mocked(fetch).mock.calls[2][1]?.headers).toMatchObject({ Authorization: 'Bearer new-token' });
  });

  it('still signs out when the refresh token is refused', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(expired()).mockResolvedValueOnce(expired());
    await expect(apiClient('/api/drive')).rejects.toThrow('Authentication expired');
    expect(getToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});
