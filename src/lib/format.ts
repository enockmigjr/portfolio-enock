import type { CoverTheme, Project, Settings } from '../../shared/types';

export interface ThemeMeta {
  bg: string;
  fg: string;
  accent: string;
  muted: string;
  label: string;
}

export const THEME_META: Record<CoverTheme, ThemeMeta> = {
  acid: { bg: '#D7FF3E', fg: '#0B0B0C', accent: '#FF5B22', muted: 'rgba(11,11,12,0.64)', label: 'Acid' },
  flame: { bg: '#FF5B22', fg: '#0B0B0C', accent: '#F2EEE4', muted: 'rgba(11,11,12,0.68)', label: 'Flame' },
  bone: { bg: '#F2EEE4', fg: '#0B0B0C', accent: '#FF5B22', muted: 'rgba(11,11,12,0.62)', label: 'Bone' },
  cobalt: { bg: '#2F49FF', fg: '#F2EEE4', accent: '#D7FF3E', muted: 'rgba(242,238,228,0.72)', label: 'Cobalt' },
  ink: { bg: '#18181B', fg: '#F2EEE4', accent: '#D7FF3E', muted: 'rgba(242,238,228,0.66)', label: 'Ink' },
};

export const COVER_THEMES: CoverTheme[] = ['acid', 'flame', 'bone', 'cobalt', 'ink'];

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dateShortFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatter = new Intl.NumberFormat('fr-FR');

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateShortFormatter.format(date);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date);
}

export function relativeTime(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return '—';
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '—';
  const diff = Math.max(0, Math.floor((nowMs - time) / 1000));
  if (diff < 45) return "à l'instant";
  if (diff < 60 * 60) return `il y a ${Math.max(1, Math.floor(diff / 60))} min`;
  if (diff < 24 * 60 * 60) return `il y a ${Math.floor(diff / 3600)} h`;
  if (diff < 48 * 60 * 60) return `hier à ${new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(time))}`;
  if (diff < 7 * 24 * 60 * 60) return `il y a ${Math.floor(diff / (24 * 3600))} j`;
  return formatDate(iso);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  if (safe < 60) return `${safe} s`;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes < 60) return rest > 0 ? `${minutes} min ${rest} s` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number(value) || 0);
}

export function formatClock(timezone: string, date: Date): string {
  try {
    let formatter = timeFormatterCache.get(timezone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: timezone });
      timeFormatterCache.set(timezone, formatter);
    }
    return formatter.format(date);
  } catch {
    return '--:--:--';
  }
}

export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value)} %`;
}

export function formatDelta(current: number, previous: number): { text: string; direction: 'up' | 'down' | 'flat' } {
  if (previous <= 0) {
    if (current <= 0) return { text: '0 %', direction: 'flat' };
    return { text: 'Nouveau', direction: 'up' };
  }
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change * 10) / 10;
  if (rounded === 0) return { text: '0 %', direction: 'flat' };
  return { text: `${rounded > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(rounded)} %`, direction: rounded > 0 ? 'up' : 'down' };
}

export function phoneHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function pageTitleFor(pathname: string, settings: Settings, projects: Project[]): string {
  if (pathname.startsWith('/chantiers/')) {
    const slug = decodeURIComponent(pathname.split('/')[2] || '');
    const project = projects.find((item) => item.slug === slug);
    if (project) return `${project.title} — ${settings.name}`;
    return `Chantier introuvable — ${settings.name}`;
  }
  return settings.seoTitle;
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}