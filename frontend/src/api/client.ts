/**
 * Thin fetch wrapper for the InfraMind backend. All requests use the relative
 * /api path: Vite forwards it in development, nginx in containers.
 */

export const API_BASE = '/api/v1';
const DEFAULT_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  /** HTTP status, or 0 when the backend could not be reached. */
  readonly status: number;
  /** Server-provided `detail`, when present. */
  readonly detail: string | undefined;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }

  /** 503 (dependency unavailable), 502/504, network failure or timeout: worth trying again. */
  get retryable(): boolean {
    return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504;
  }

  /** Short message suitable for showing to the user. */
  get userMessage(): string {
    if (this.status === 0) return 'The InfraMind backend could not be reached.';
    if (this.status === 503) return this.detail ?? 'A required service is temporarily unavailable.';
    return this.detail ?? this.message;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

export async function readDetail(response: Response): Promise<string | undefined> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === 'object' && 'detail' in data) {
      const { detail } = data as { detail: unknown };
      if (typeof detail === 'string') return detail;
      // FastAPI validation errors: [{ msg, loc, ... }]
      if (Array.isArray(detail)) {
        return detail
          .map((d) => (d && typeof d === 'object' && 'msg' in d ? String(d.msg) : ''))
          .filter(Boolean)
          .join('; ');
      }
    }
  } catch {
    // Body was not JSON.
  }
  return undefined;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combined,
    });
  } catch (error) {
    // Caller cancellation (e.g. TanStack Query) must propagate unchanged.
    if (signal?.aborted) throw error;
    if (timeout.aborted) throw new ApiError(0, 'The request timed out.');
    throw new ApiError(0, 'Network error');
  }

  if (!response.ok) {
    const detail = await readDetail(response);
    // The Vite proxy answers 500/502/504 with an empty body when the backend is down.
    const status = response.status;
    throw new ApiError(status, detail ?? `Request failed with status ${status}`, detail);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const apiGet = <T>(path: string, query?: Query, signal?: AbortSignal) =>
  apiRequest<T>(path, { query, signal });
