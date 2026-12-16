import type { ContentPayload } from '../../shared/types';

export class ApiError extends Error {
  status: number;
  field?: string;

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  admin?: boolean;
  keepalive?: boolean;
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.admin) headers['X-Requested-With'] = 'emj-admin';

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
      keepalive: options.keepalive,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.', 0);
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const data = payload as { error?: string; field?: string } | null;
    throw new ApiError(data?.error || 'Une erreur est survenue. Réessayez dans un instant.', response.status, data?.field);
  }

  return payload as T;
}

export function fetchContent(signal?: AbortSignal): Promise<ContentPayload> {
  return api<ContentPayload>('/api/content', { signal });
}

export function sendContact(payload: {
  name: string;
  email: string;
  company: string;
  subject: string;
  message: string;
  visitorId: string | null;
  website: string;
}): Promise<{ ok: boolean; id?: number }> {
  return api<{ ok: boolean; id?: number }>('/api/contact', { method: 'POST', body: payload });
}