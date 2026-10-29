// Minimal API client for talking to the RecoverAI backend.
// Vite's dev server proxies "/api/*" to the backend (see vite.config.ts),
// so relative paths work in both dev and prod as long as the backend
// is served/proxied under the same origin.

export const API_BASE_URL = '/api';

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`);
  if (!res.ok) {
    throw new Error(`Request to ${path} failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

interface ApiErrorEnvelope {
  success: false;
  error: { message: string; code: string; details?: unknown };
}

/** Thrown by apiGetData on failure — carries the HTTP status and backend error code so callers can distinguish e.g. 404 from other failures. */
export class ApiRequestError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

/**
 * For endpoints using the standard { success, data } / { success, error }
 * response envelope (everything except /health, which is a deliberate
 * exception — see backend/src/routes/healthRoutes.ts). Unwraps `data`
 * on success, or throws an ApiRequestError with the backend's own error
 * message/status/code on failure.
 */
export async function apiGetData<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`);
  const body = (await res.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;

  if (!body.success) {
    throw new ApiRequestError(body.error.message, res.status, body.error.code);
  }
  if (!res.ok) {
    throw new ApiRequestError(`Request to ${path} failed with status ${res.status}`, res.status);
  }
  return body.data;
}

/** Same envelope handling as apiGetData, for POST endpoints that don't need a request body. */
export async function apiPostData<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { method: 'POST' });
  const body = (await res.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;

  if (!body.success) {
    throw new ApiRequestError(body.error.message, res.status, body.error.code);
  }
  if (!res.ok) {
    throw new ApiRequestError(`Request to ${path} failed with status ${res.status}`, res.status);
  }
  return body.data;
}

/** Same envelope handling as apiGetData, for POST endpoints that take a JSON request body. */
export async function apiPostJson<T>(path: string, payload: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as ApiSuccessEnvelope<T> | ApiErrorEnvelope;

  if (!body.success) {
    throw new ApiRequestError(body.error.message, res.status, body.error.code);
  }
  if (!res.ok) {
    throw new ApiRequestError(`Request to ${path} failed with status ${res.status}`, res.status);
  }
  return body.data;
}
