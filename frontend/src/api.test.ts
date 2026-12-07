import { afterEach, expect, it, vi } from 'vitest';
import { api, ApiError, apiFile, refreshCsrf } from './api';

afterEach(() => vi.unstubAllGlobals());
it('downloads a file with the server file name and reports server errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('a;b', {
    headers: { 'Content-Disposition': "attachment; filename=obracun.csv; filename*=UTF-8''obracun.csv" },
  })));
  const file = await apiFile('/groups/1/export');
  expect(file.name).toBe('obracun.csv');
  expect(await file.blob.text()).toBe('a;b');

  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'Izberite veljavno obdobje.' }, { status: 400 })));
  await expect(apiFile('/groups/1/export')).rejects.toMatchObject({ status: 400, message: 'Izberite veljavno obdobje.' });
});
it('sends CSRF and same-origin credentials for mutations', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ token: 'csrf-test' })).mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetcher);
  await refreshCsrf(); await api('/auth/logout', {});
  expect(fetcher.mock.calls[1]).toEqual(['/api/auth/logout', expect.objectContaining({ method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': 'csrf-test' }, body: '{}' })]);
});
it('reports expired sessions and handles non-JSON server errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 401 })));
  await expect(api('/accounts')).rejects.toMatchObject({ status: 401, message: 'Seja je potekla. Ponovno se prijavite.' });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('unavailable', { status: 503 })));
  await expect(api('/accounts')).rejects.toBeInstanceOf(ApiError);
});
