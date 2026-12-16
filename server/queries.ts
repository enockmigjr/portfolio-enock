import { config } from './config';
import { all, get, getMessageDbRow, getVisitorDbRow, mapMessage, mapVisitor, type MessageDbRow, type SqlArgs, type VisitorDbRow } from './db';
import type {
  LiveVisitor,
  MessageListResponse,
  MessageRow,
  MessageStatus,
  OverviewData,
  PageviewRow,
  PulseData,
  VisitorDetail,
  VisitorEvent,
  VisitorListResponse,
  VisitorRow,
} from '../shared/types';

const DAY_MS = 24 * 60 * 60 * 1000;

interface VisitDbRow {
  id: string;
  visitor_id: string;
  started_at: string;
  last_seen: string;
  duration_seconds: number;
  landing_page: string;
  exit_page: string;
  pageviews_count: number;
  source: string;
  medium: string;
  campaign: string;
  referrer: string;
  device: string;
  browser: string;
  os: string;
  city: string;
  country: string;
  timezone: string;
  language: string;
}

interface PageviewDbRow {
  id: number;
  visitor_id: string;
  visit_id: string;
  path: string;
  title: string;
  duration_seconds: number;
  created_at: string;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

async function countRows(sql: string, args: SqlArgs = []): Promise<number> {
  const row = await get<{ c: number }>(sql, args);
  return row ? Number(row.c) : 0;
}

export async function countLiveVisitors(nowMs = Date.now()): Promise<number> {
  const cutoff = new Date(nowMs - config.liveWindowMs).toISOString();
  return countRows('SELECT COUNT(DISTINCT visitor_id) AS c FROM visits WHERE last_seen >= ?', [cutoff]);
}

export async function getLiveVisitors(nowMs = Date.now()): Promise<LiveVisitor[]> {
  const cutoff = new Date(nowMs - config.liveWindowMs).toISOString();
  const rows = await all<{
    session_id: string;
    visitor_id: string;
    exit_page: string;
    city: string;
    country: string;
    device: string;
    source: string;
    last_seen: string;
    name: string;
    email: string;
  }>(
    `SELECT s.id AS session_id, s.visitor_id, s.exit_page, s.city, s.country, s.device, s.source, s.last_seen, v.name, v.email
     FROM visits s JOIN visitors v ON v.id = s.visitor_id
     WHERE s.last_seen >= ?
     ORDER BY s.last_seen DESC
     LIMIT 60`,
    [cutoff]
  );

  const seen = new Set<string>();
  const result: LiveVisitor[] = [];
  for (const row of rows) {
    if (seen.has(row.visitor_id)) continue;
    seen.add(row.visitor_id);
    const identified = Boolean(row.email);
    result.push({
      visitorId: row.visitor_id,
      sessionId: row.session_id,
      label: identified ? row.name || row.email : 'Visiteur anonyme',
      path: row.exit_page,
      city: row.city,
      country: row.country,
      device: row.device,
      source: row.source,
      lastSeen: row.last_seen,
      identified,
    });
  }
  return result;
}

export interface VisitorListOptions {
  period: number;
  status: 'all' | 'identified' | 'anonymous';
  q: string;
  page: number;
  limit: number;
}

export async function listVisitors(options: VisitorListOptions): Promise<VisitorListResponse> {
  const now = Date.now();
  const cutoff = new Date(now - options.period * DAY_MS).toISOString();
  const where: string[] = ['v.last_seen >= ?'];
  const params: SqlArgs = [cutoff];

  if (options.status === 'identified') where.push("v.email <> ''");
  if (options.status === 'anonymous') where.push("v.email = ''");

  const q = options.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    where.push(
      "(v.name LIKE ? ESCAPE '\\' OR v.email LIKE ? ESCAPE '\\' OR v.company LIKE ? ESCAPE '\\' OR v.city LIKE ? ESCAPE '\\' OR v.country LIKE ? ESCAPE '\\' OR v.id LIKE ? ESCAPE '\\')"
    );
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (options.page - 1) * options.limit;
  const [total, rows, liveCount] = await Promise.all([
    countRows(`SELECT COUNT(*) AS c FROM visitors v ${whereSql}`, params),
    all<VisitorDbRow>(`SELECT v.* FROM visitors v ${whereSql} ORDER BY v.last_seen DESC LIMIT ? OFFSET ?`, [...params, options.limit, offset]),
    countLiveVisitors(now),
  ]);

  return {
    items: rows.map((row) => mapVisitor(row, now)),
    total,
    page: options.page,
    limit: options.limit,
    liveCount,
  };
}

export async function getRecentVisitors(limit = 5, nowMs = Date.now()): Promise<VisitorRow[]> {
  const rows = await all<VisitorDbRow>('SELECT * FROM visitors ORDER BY last_seen DESC LIMIT ?', [limit]);
  return rows.map((row) => mapVisitor(row, nowMs));
}

export async function getVisitorsForExport(): Promise<VisitorRow[]> {
  const now = Date.now();
  const rows = await all<VisitorDbRow>('SELECT * FROM visitors ORDER BY last_seen DESC');
  return rows.map((row) => mapVisitor(row, now));
}

export async function getVisitorDetail(id: string): Promise<VisitorDetail | null> {
  const visitorRow = await getVisitorDbRow(id);
  if (!visitorRow) return null;
  const now = Date.now();
  const base = mapVisitor(visitorRow, now);

  const [visitRows, pageviewRows, eventRows, messageRows] = await Promise.all([
    all<VisitDbRow>('SELECT * FROM visits WHERE visitor_id = ? ORDER BY started_at DESC', [id]),
    all<PageviewDbRow>('SELECT * FROM pageviews WHERE visitor_id = ? ORDER BY created_at ASC, id ASC', [id]),
    all<{ id: number; type: string; label: string; path: string; created_at: string }>('SELECT id, type, label, path, created_at FROM events WHERE visitor_id = ? ORDER BY created_at DESC LIMIT 100', [id]),
    all<MessageDbRow>('SELECT * FROM messages WHERE visitor_id = ? ORDER BY created_at DESC', [id]),
  ]);

  const pageviewsByVisit = new Map<string, PageviewRow[]>();
  for (const row of pageviewRows) {
    const list = pageviewsByVisit.get(row.visit_id) ?? [];
    list.push({
      id: Number(row.id),
      visitId: row.visit_id,
      path: row.path,
      title: row.title,
      durationSeconds: Number(row.duration_seconds),
      createdAt: row.created_at,
    });
    pageviewsByVisit.set(row.visit_id, list);
  }

  const visits = visitRows.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    lastSeen: row.last_seen,
    durationSeconds: Number(row.duration_seconds),
    landingPage: row.landing_page,
    exitPage: row.exit_page,
    pageviewsCount: Number(row.pageviews_count),
    source: row.source,
    medium: row.medium,
    campaign: row.campaign,
    referrer: row.referrer,
    device: row.device,
    browser: row.browser,
    os: row.os,
    city: row.city,
    country: row.country,
    timezone: row.timezone,
    language: row.language,
    pageviews: pageviewsByVisit.get(row.id) ?? [],
  }));

  const events: VisitorEvent[] = eventRows.map((row) => ({ id: Number(row.id), type: row.type, label: row.label, path: row.path, createdAt: row.created_at }));

  return {
    ...base,
    visits,
    events,
    messages: messageRows.map((row) => mapMessage(row)),
  };
}

export interface MessageListOptions {
  status: 'all' | MessageStatus;
  q: string;
  page: number;
  limit: number;
}

async function getMessageCounts(): Promise<Record<'all' | MessageStatus, number>> {
  const rows = await all<{ status: string; c: number }>('SELECT status, COUNT(*) AS c FROM messages GROUP BY status');
  const counts: Record<'all' | MessageStatus, number> = { all: 0, new: 0, read: 0, replied: 0, archived: 0 };
  for (const row of rows) {
    const count = Number(row.c);
    counts.all += count;
    if (row.status === 'new' || row.status === 'read' || row.status === 'replied' || row.status === 'archived') {
      counts[row.status] = count;
    }
  }
  return counts;
}

export async function listMessages(options: MessageListOptions): Promise<MessageListResponse> {
  const where: string[] = [];
  const params: SqlArgs = [];
  if (options.status !== 'all') {
    where.push('status = ?');
    params.push(options.status);
  }
  const q = options.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    where.push("(name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR subject LIKE ? ESCAPE '\\' OR message LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern, pattern, pattern, pattern);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (options.page - 1) * options.limit;
  const [total, rows, counts] = await Promise.all([
    countRows(`SELECT COUNT(*) AS c FROM messages ${whereSql}`, params),
    all<MessageDbRow>(`SELECT * FROM messages ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...params, options.limit, offset]),
    getMessageCounts(),
  ]);
  return { items: rows.map((row) => mapMessage(row)), total, page: options.page, limit: options.limit, counts };
}

export async function getUnreadMessages(): Promise<number> {
  return countRows("SELECT COUNT(*) AS c FROM messages WHERE status = 'new'");
}

export async function getRecentMessages(limit = 4): Promise<MessageRow[]> {
  const rows = await all<MessageDbRow>('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT ?', [limit]);
  return rows.map((row) => mapMessage(row));
}

export { getMessageDbRow, getVisitorDbRow };
interface PeriodStats {
  visitors: number;
  sessions: number;
  pageviews: number;
  messages: number;
  avgDurationSeconds: number;
}

async function getPeriodStats(startIso: string, endIso?: string): Promise<PeriodStats> {
  const range = endIso ? '>= ? AND started_at < ?' : '>= ?';
  const rangeCreated = endIso ? '>= ? AND created_at < ?' : '>= ?';
  const args: SqlArgs = endIso ? [startIso, endIso] : [startIso];
  const [visitors, sessions, pageviews, messages, avgRow] = await Promise.all([
    countRows(`SELECT COUNT(DISTINCT visitor_id) AS c FROM visits WHERE started_at ${range}`, args),
    countRows(`SELECT COUNT(*) AS c FROM visits WHERE started_at ${range}`, args),
    countRows(`SELECT COUNT(*) AS c FROM pageviews WHERE created_at ${rangeCreated}`, args),
    countRows(`SELECT COUNT(*) AS c FROM messages WHERE created_at ${rangeCreated}`, args),
    get<{ a: number }>(`SELECT COALESCE(AVG(duration_seconds), 0) AS a FROM visits WHERE started_at ${range}`, args),
  ]);
  return { visitors, sessions, pageviews, messages, avgDurationSeconds: Math.round(Number(avgRow?.a) || 0) };
}

const dayFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export async function getOverview(days: number): Promise<OverviewData> {
  const nowMs = Date.now();
  const sinceIso = new Date(nowMs - days * DAY_MS).toISOString();
  const prevSinceIso = new Date(nowMs - days * 2 * DAY_MS).toISOString();
  const seriesStart = new Date(Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate() - (days - 1))).toISOString();

  const [current, previous, visitDays, pageviewDays, sourceRows, pageRows, deviceRows, locationRows, liveVisitors, liveCount, recentVisitors, recentMessages, unreadMessages] =
    await Promise.all([
      getPeriodStats(sinceIso),
      getPeriodStats(prevSinceIso, sinceIso),
      all<{ day: string; sessions: number; visitors: number }>(
        'SELECT substr(started_at, 1, 10) AS day, COUNT(*) AS sessions, COUNT(DISTINCT visitor_id) AS visitors FROM visits WHERE started_at >= ? GROUP BY day',
        [seriesStart]
      ),
      all<{ day: string; c: number }>('SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS c FROM pageviews WHERE created_at >= ? GROUP BY day', [seriesStart]),
      all<{ label: string; count: number }>('SELECT source AS label, COUNT(*) AS count FROM visits WHERE started_at >= ? GROUP BY source ORDER BY count DESC LIMIT 6', [sinceIso]),
      all<{ label: string; count: number }>('SELECT path AS label, COUNT(*) AS count FROM pageviews WHERE created_at >= ? GROUP BY path ORDER BY count DESC LIMIT 6', [sinceIso]),
      all<{ label: string; count: number }>("SELECT CASE WHEN device <> '' THEN device ELSE 'Inconnu' END AS label, COUNT(*) AS count FROM visits WHERE started_at >= ? GROUP BY label ORDER BY count DESC LIMIT 6", [sinceIso]),
      all<{ label: string; count: number }>(
        `SELECT CASE WHEN city <> '' AND country <> '' THEN city || ', ' || country WHEN country <> '' THEN country ELSE city END AS label, COUNT(*) AS count
         FROM visits WHERE started_at >= ? AND (city <> '' OR country <> '') GROUP BY label ORDER BY count DESC LIMIT 6`,
        [sinceIso]
      ),
      getLiveVisitors(nowMs),
      countLiveVisitors(nowMs),
      getRecentVisitors(5, nowMs),
      getRecentMessages(4),
      getUnreadMessages(),
    ]);

  const visitMap = new Map(visitDays.map((row) => [row.day, row]));
  const pvMap = new Map(pageviewDays.map((row) => [row.day, Number(row.c)]));
  const series: OverviewData['series'] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate() - i));
    const key = date.toISOString().slice(0, 10);
    const visitRow = visitMap.get(key);
    series.push({
      date: key,
      label: dayFormatter.format(new Date(`${key}T12:00:00Z`)),
      visitors: Number(visitRow?.visitors ?? 0),
      sessions: Number(visitRow?.sessions ?? 0),
      pageviews: pvMap.get(key) ?? 0,
    });
  }

  const sources = sourceRows.map((row) => ({ label: row.label || 'Direct', count: Number(row.count) }));
  const pages = pageRows.map((row) => ({ label: row.label || '/', count: Number(row.count) }));
  const devices = deviceRows.map((row) => ({ label: row.label, count: Number(row.count) }));
  const locations = locationRows.map((row) => ({ label: row.label, count: Number(row.count) }));

  return {
    periodDays: days,
    generatedAt: new Date(nowMs).toISOString(),
    kpis: {
      visitors: current.visitors,
      sessions: current.sessions,
      pageviews: current.pageviews,
      messages: current.messages,
      avgDurationSeconds: current.avgDurationSeconds,
      conversionRate: current.visitors > 0 ? Math.round((current.messages / current.visitors) * 1000) / 10 : 0,
    },
    previous: {
      visitors: previous.visitors,
      sessions: previous.sessions,
      pageviews: previous.pageviews,
      messages: previous.messages,
    },
    series,
    sources,
    pages,
    devices,
    locations,
    live: { count: liveCount, visitors: liveVisitors },
    recentVisitors,
    recentMessages,
    unreadMessages,
  };
}

export async function getPulse(): Promise<PulseData> {
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const [live, unreadMessages, newMessagesToday] = await Promise.all([
    countLiveVisitors(now.getTime()),
    getUnreadMessages(),
    countRows('SELECT COUNT(*) AS c FROM messages WHERE created_at >= ?', [startOfDay]),
  ]);
  return { live, unreadMessages, newMessagesToday };
}

/* ----------------------------- Export CSV ----------------------------- */

function csvEscape(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(','), ...rows.map((row) => row.map(csvEscape).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const STATUS_LABELS: Record<MessageStatus, string> = { new: 'Nouveau', read: 'Lu', replied: 'Répondu', archived: 'Archivé' };

export async function exportVisitorsCsv(): Promise<string> {
  const visitors = await getVisitorsForExport();
  return toCsv(
    [
      'ID visiteur',
      'Statut',
      'Nom',
      'Email',
      'Entreprise',
      'Localisation',
      'Fuseau horaire',
      'Langue',
      'Appareil',
      'Navigateur',
      'Système',
      'Source',
      'Référent',
      'Première visite',
      'Dernière visite',
      'Sessions',
      'Pages vues',
      'Note',
    ],
    visitors.map((visitor) => [
      visitor.id,
      visitor.email ? 'Identifié' : 'Anonyme',
      visitor.name,
      visitor.email,
      visitor.company,
      [visitor.city, visitor.country].filter(Boolean).join(', '),
      visitor.timezone,
      visitor.language,
      visitor.device,
      visitor.browser,
      visitor.os,
      visitor.source,
      visitor.referrer,
      visitor.firstSeen,
      visitor.lastSeen,
      visitor.visitsCount,
      visitor.pageviewsCount,
      visitor.note,
    ])
  );
}

export async function exportMessagesCsv(): Promise<string> {
  const rows = await all<MessageDbRow>('SELECT * FROM messages ORDER BY created_at DESC, id DESC');
  return toCsv(
    ['ID', 'Statut', 'Nom', 'Email', 'Entreprise', 'Sujet', 'Message', 'Reçu le', 'Lu le', 'Répondu le'],
    rows.map((row) => [
      Number(row.id),
      STATUS_LABELS[(row.status as MessageStatus) || 'new'] || row.status,
      row.name,
      row.email,
      row.company,
      row.subject,
      row.message,
      row.created_at,
      row.read_at,
      row.replied_at,
    ])
  );
}