/**
 * Only a refused refresh token ends the session. A server that is down or busy
 * at that moment does not.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient, getToken, setAuth } from '../../apps/shared/config';

const USER = { id: 'u1', username: 'ann', email: 'ann@example.com', role: 'user' };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const expired = () => json(403, { error: 'Invalid or expired token' });

describe('apiClient: the token refresh gets no answer', () => {
  beforeEach(() => {
    setAuth('old-token', 'refresh-token', USER);
    vi.mocked(fetch).mockResolvedValueOnce(expired());
  });

  it('stays signed in when the network fails', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiClient('/api/drive')).rejects.toThrow('Failed to fetch');
    expect(getToken()).toBe('old-token');
  });

  it.each([429, 500, 503])('stays signed in when the refresh answers %i', async (status) => {
    vi.mocked(fetch).mockResolvedValueOnce(json(status, { error: 'busy' }));
    await expect(apiClient('/api/drive')).rejects.toThrow(`API Error: ${status}`);
    expect(getToken()).toBe('old-token');
  });

  it('signs out when the refresh token is refused', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(expired());
    await expect(apiClient('/api/drive')).rejects.toThrow('Authentication expired');
    expect(getToken()).toBeNull();
  });
});
