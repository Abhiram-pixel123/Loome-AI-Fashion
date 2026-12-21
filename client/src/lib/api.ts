/**
 * API service layer. All requests go through here:
 *  - cookies carry the session (httpOnly; JS never sees tokens)
 *  - the CSRF double-submit token is echoed on writes
 *  - a 401 triggers one silent refresh-and-retry
 */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: Record<string, string> & { alternatives?: unknown[] }) {
    super(message);
  }
}

function csrfToken() {
  return document.cookie.split('; ').find((c) => c.startsWith('loome_csrf='))?.split('=')[1] ?? '';
}

let refreshing: Promise<boolean> | null = null;
export async function refresh() {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'x-csrf-token': csrfToken() } })
    .then(async (r) => r.ok && !!(await r.json().catch(() => null))?.user)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

async function ensureCsrf() {
  if (!csrfToken()) await fetch('/api/categories', { credentials: 'include' });
}

async function request<T>(method: string, url: string, body?: unknown, retry = true): Promise<T> {
  if (method !== 'GET') await ensureCsrf();
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${url}`, {
      method,
      credentials: 'include',
      headers: { ...(isForm ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'x-csrf-token': csrfToken() } : {}) },
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach LOOME right now. Check your connection and try again.');
  }
  if (res.status === 401 && retry && !url.startsWith('/auth/')) {
    if (await refresh()) return request<T>(method, url, body, false);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.message ?? 'Something went wrong. Please try again.', e?.code, e?.details);
  }
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body),
  patch: <T>(url: string, body?: unknown) => request<T>('PATCH', url, body),
  del: <T>(url: string) => request<T>('DELETE', url),
  upload: (purpose: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ id: string; url: string; visibility: string }>('POST', `/uploads?purpose=${purpose}`, fd);
  },
};

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
