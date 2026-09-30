import { apiBaseUrl } from '../registrationApi';
import { emitNetworkRequestFailed } from './networkEvents';

export type ApiErrorCode =
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INTERNAL'
  | 'NETWORK'
  | 'UNKNOWN';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
  };
}

export function getApiBaseUrl(): string {
  return apiBaseUrl();
}

function buildUrl(path: string): string {
  const base = getApiBaseUrl().replace(/\/+$/, '');
  return `${base}${path}`;
}

function isAbortError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const name = 'name' in error ? String(error.name) : '';
  if (name === 'AbortError') {
    return true;
  }
  const message = 'message' in error ? String(error.message) : '';
  return /abort/i.test(message);
}

async function parseBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function toApiError(status: number, body: unknown): ApiError {
  const envelope = (body ?? {}) as ErrorEnvelope;
  const rawCode =
    typeof envelope.error?.code === 'string' ? envelope.error.code : undefined;
  const code = (rawCode as ApiErrorCode | undefined) ?? 'UNKNOWN';
  const message =
    typeof envelope.error?.message === 'string' &&
    envelope.error.message.length > 0
      ? envelope.error.message
      : `Request failed with status ${status}`;
  return new ApiError(status, code, message);
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  authToken?: string,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  if (extraHeaders) {
    Object.assign(headers, extraHeaders);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (!isAbortError(error)) {
      emitNetworkRequestFailed();
    }
    throw new ApiError(0, 'NETWORK', 'Network request failed');
  }

  const parsed = await parseBody(response);
  if (!response.ok) {
    throw toApiError(response.status, parsed);
  }
  return parsed as T;
}

export interface ApiRequestOptions {
  authToken?: string;
  headers?: Record<string, string>;
}

export function apiGet<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(
    'GET',
    path,
    undefined,
    options?.authToken,
    options?.headers,
  );
}

export function apiPost<T>(
  path: string,
  payload: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(
    'POST',
    path,
    payload,
    options?.authToken,
    options?.headers,
  );
}

export function apiPut<T>(
  path: string,
  payload: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>('PUT', path, payload, options?.authToken, options?.headers);
}

export function apiPatch<T>(
  path: string,
  payload: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(
    'PATCH',
    path,
    payload,
    options?.authToken,
    options?.headers,
  );
}
export function apiDelete<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(
    'DELETE',
    path,
    undefined,
    options?.authToken,
    options?.headers,
  );
}
