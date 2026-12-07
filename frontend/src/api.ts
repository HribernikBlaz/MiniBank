// Prazno = isti izvor kot frontend (produkcija v enem servisu, razvoj prek Vite proxyja).
const base = import.meta.env.VITE_API_URL ?? '';
let token = '';
export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function refreshCsrf() {
  const response = await fetch(`${base}/api/auth/csrf`, { credentials: 'same-origin' });
  if (!response.ok) throw new ApiError('Povezava s strežnikom ni uspela', response.status);
  token = (await response.json()).token;
}
async function failure(response: Response) {
  const error = await response.json().catch(() => ({}));
  return new ApiError(error.message || (response.status === 401 ? 'Seja je potekla. Ponovno se prijavite.' : 'Zahteva ni uspela'), response.status);
}
export async function apiFile(path: string) {
  const response = await fetch(`${base}/api${path}`, { credentials: 'same-origin' });
  if (!response.ok)
    throw await failure(response);

  const name = response.headers.get('Content-Disposition')?.match(/filename=([^;]+)/)?.[1] ?? 'izvoz.csv';
  return { name, blob: await response.blob() };
}
export async function api<T>(path: string, body?: unknown, key?: string): Promise<T> {
  if (body !== undefined && !token) await refreshCsrf();
  const response = await fetch(`${base}/api${path}`, {
    method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
    headers: body === undefined ? {} : {
      'Content-Type': 'application/json', 'X-CSRF-TOKEN': token, ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok)
    throw await failure(response);
  return response.status === 204 ? undefined as T : response.json();
}
