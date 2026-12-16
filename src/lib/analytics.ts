import { api, ApiError } from './api';

const VISITOR_KEY = 'emj_visitor_id';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type TrackedEvent =
  | 'cv_download'
  | 'contact_click'
  | 'project_view'
  | 'email_click'
  | 'phone_click';

interface TrackerState {
  visitorId: string;
  visitId: string;
  pageviewId: number | null;
  lastPath: string;
}

type TrackSessionResponse =
  | { tracked: false }
  | { tracked: true; visitorId: string; visitId: string; pageviewId: number };

let state: TrackerState | null = null;
let starting: Promise<void> | null = null;
let heartbeatTimer: number | null = null;
let listenersAttached = false;

function shouldTrack(): boolean {
  if (typeof window === 'undefined') return false;
  const dnt = navigator.doNotTrack === '1' || (window as unknown as { doNotTrack?: string }).doNotTrack === '1';
  return !dnt;
}

function readStoredVisitorId(): string | null {
  try {
    const value = window.localStorage.getItem(VISITOR_KEY);
    return value && UUID_RE.test(value) ? value : null;
  } catch {
    return null;
  }
}

function storeVisitorId(id: string): void {
  try {
    window.localStorage.setItem(VISITOR_KEY, id);
  } catch {
    // Stockage indisponible (navigation privée stricte) : l'identifiant reste en mémoire.
  }
}

export function getVisitorId(): string | null {
  return state?.visitorId ?? readStoredVisitorId();
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

function safeTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

function heartbeatPayload() {
  if (!state) return null;
  return { visitorId: state.visitorId, visitId: state.visitId, pageviewId: state.pageviewId, type: 'heartbeat' as const };
}

function sendHeartbeat(useBeacon = false): void {
  const payload = heartbeatPayload();
  if (!payload) return;
  if (useBeacon && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      if (navigator.sendBeacon('/api/track/heartbeat', blob)) return;
    } catch {
      // Repli sur fetch ci-dessous.
    }
  }
  api('/api/track/heartbeat', { method: 'POST', body: payload, keepalive: true }).catch(() => undefined);
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') sendHeartbeat(false);
}

function onPageHide(): void {
  sendHeartbeat(true);
}

function attachLifecycle(): void {
  if (heartbeatTimer === null) {
    heartbeatTimer = window.setInterval(() => sendHeartbeat(false), 20000);
  }
  if (!listenersAttached) {
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    listenersAttached = true;
  }
}

function detachLifecycle(): void {
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (listenersAttached) {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    listenersAttached = false;
  }
}

async function startSession(path: string, title: string): Promise<void> {
  if (!shouldTrack()) return;
  if (starting) return starting;

  starting = (async () => {
    const params = new URLSearchParams(window.location.search);
    const body = {
      visitorId: readStoredVisitorId() ?? makeUuid(),
      path,
      title,
      referrer: document.referrer || '',
      screen: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || '',
      timezone: safeTimezone(),
      utmSource: params.get('utm_source') ?? '',
      utmMedium: params.get('utm_medium') ?? '',
      utmCampaign: params.get('utm_campaign') ?? '',
    };
    try {
      const result = await api<TrackSessionResponse>('/api/track/session', { method: 'POST', body });
      if (!result.tracked) return;
      storeVisitorId(result.visitorId);
      state = { visitorId: result.visitorId, visitId: result.visitId, pageviewId: result.pageviewId, lastPath: path };
      attachLifecycle();
    } catch {
      // La mesure d'audience ne doit jamais gêner la navigation.
    }
  })();

  try {
    await starting;
  } finally {
    starting = null;
  }
}

export async function trackRoute(path: string, title: string): Promise<void> {
  if (!shouldTrack()) return;

  if (!state) {
    await startSession(path, title);
    return;
  }

  if (state.lastPath === path) return;
  const current = state;
  current.lastPath = path;

  try {
    const result = await api<{ pageviewId: number }>('/api/track/pageview', {
      method: 'POST',
      body: { visitorId: current.visitorId, visitId: current.visitId, path, title },
      keepalive: true,
    });
    if (state === current) current.pageviewId = result.pageviewId;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      state = null;
      current.pageviewId = null;
      await startSession(path, title);
    }
  }
}

export function trackEvent(type: TrackedEvent, label: string): void {
  if (!state || !shouldTrack()) return;
  api('/api/track/event', {
    method: 'POST',
    body: { visitorId: state.visitorId, visitId: state.visitId, type, label: label.slice(0, 140), path: window.location.pathname },
    keepalive: true,
  }).catch(() => undefined);
}

export function stopTracking(): void {
  detachLifecycle();
  state = null;
}