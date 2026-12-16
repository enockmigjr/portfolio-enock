import { api, ApiError } from '../lib/api';
import type { AdminUser } from '../../shared/types';

export interface AdminRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

const ADMIN_BASE = '/api/admin';

function resolvePath(path: string): string {
  if (path.startsWith('/api/')) return path;
  return `${ADMIN_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function errorMessage(error: unknown, fallback = 'Une erreur est survenue. Réessayez dans un instant.'): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function handleUnauthorized(): void {
  window.dispatchEvent(new Event('emj:admin-unauthorized'));
}

export async function adminApi<T>(path: string, options: AdminRequestOptions = {}): Promise<T> {
  try {
    return await api<T>(resolvePath(path), { ...options, admin: true });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) handleUnauthorized();
    throw error;
  }
}

export function adminLogin(email: string, password: string): Promise<{ user: AdminUser }> {
  return api<{ user: AdminUser }>(`${ADMIN_BASE}/login`, { method: 'POST', body: { email, password } });
}

export async function adminLogout(): Promise<void> {
  try {
    await api<void>(`${ADMIN_BASE}/logout`, { method: 'POST', admin: true });
  } catch {
    // La session est peut-être déjà expirée : on considère la déconnexion effective.
  }
}

export async function adminDownload(path: string, fallbackName: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(resolvePath(path), {
      credentials: 'same-origin',
      headers: { Accept: 'text/csv, application/json' },
    });
  } catch {
    throw new ApiError('Impossible de joindre le serveur pour l’export.', 0);
  }

  if (response.status === 401) {
    handleUnauthorized();
    throw new ApiError('Votre session a expiré. Reconnectez-vous.', 401);
  }

  if (!response.ok) {
    let message = 'L’export a échoué.';
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Réponse non JSON : on garde le message générique.
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const ADMIN_UNAUTHORIZED_EVENT = 'emj:admin-unauthorized';
export const ADMIN_PULSE_EVENT = 'emj:admin-pulse';

export function requestPulseRefresh(): void {
  window.dispatchEvent(new Event(ADMIN_PULSE_EVENT));
}