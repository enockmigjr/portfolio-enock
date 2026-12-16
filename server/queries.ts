import { config } from './config';
import { db, getMessageDbRow, getVisitorDbRow, mapMessage, mapVisitor } from './db';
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

interface VisitorDbRow {
  id: string;
  first_seen: string;
  last_seen: string;
  name: string;
  email: string;
  company: string;
  identified_at: string | null;
  note: string;
  country: string;
  city: string;
  timezone: string;
  language: string;
  device: string;
  browser: string;
  os: string;
  referrer: string;
  source: string;
  visits_count: number;
  pageviews_count: number;
}

interface MessageDbRow {
  id: number;
  visitor_id: string | null;
  name: string;
  email: string;
  company: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
  read_at: string | null;
  replied_at: string | null;
}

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

function countRows(sql: string, ...params: Array<string | number>): number {
  const row = db.prepare(sql).get(...params) as { c: number } | undefined;
  return row ? Number(row.c) : 0;
}

export function countLiveVisitors(nowMs = Date.now()): number {
  const cutoff = new Date(nowMs - config.liveWindowMs).toISOString();
  return countRows('SELECT COUNT(DISTINCT visitor_id) AS c FROM visits WHERE last_seen >= ?', cutoff);
}

export function getLiveVisitors(nowMs = Date.now()): LiveVisitor[] {
  const cutoff = new Date(nowMs - config.liveWindowMs).toISOString();
  const rows = db
    .prepare(
      `SELECT s.id AS session_id, s.visitor_id, s.exit_page, s.city, s.country, s.device, s.source, s.last_seen, v.name, v.email
       FROM visits s JOIN visitors v ON v.id = s.visitor_id
       WHERE s.last_seen >= ?
       ORDER BY s.last_seen DESC
       LIMIT 60`
    )
    .all(cutoff) as Array<{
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
  }>;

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

export function listVisitors(options: VisitorListOptions): VisitorListResponse {
  const now = Date.now();
  const cutoff = new Date(now - options.period * DAY_MS).toISOString();
  const where: string[] = ['v.last_seen >= ?'];
  const params: Array<string | number> = [cutoff];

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
  const total = countRows(`SELECT COUNT(*) AS c FROM visitors v ${whereSql}`, ...params);
  const offset = (options.page - 1) * options.limit;
  const rows = db
    .prepare(`SELECT v.* FROM visitors v ${whereSql} ORDER BY v.last_seen DESC LIMIT ? OFFSET ?`)
    .all(...params, options.limit, offset) as unknown as VisitorDbRow[];

  return {
    items: rows.map((row) => mapVisitor(row, now)),
    total,
    page: options.page,
    limit: options.limit,
    liveCount: countLiveVisitors(now),
  };
}

export function getRecentVisitors(limit = 5, nowMs = Date.now()): VisitorRow[] {
  const rows = db.prepare('SELECT * FROM visitors ORDER BY last_seen DESC LIMIT ?').all(limit) as unknown as VisitorDbRow[];
  return rows.map((row) => mapVisitor(row, nowMs));
}

export function getVisitorsForExport(): VisitorRow[] {
  const now = Date.now();
  const rows = db.prepare('SELECT * FROM visitors ORDER BY last_seen DESC').all() as unknown as VisitorDbRow[];
  return rows.map((row) => mapVisitor(row, now));
}

export function getVisitorDetail(id: string): VisitorDetail | null {
  const visitorRow = getVisitorDbRow(id) as unknown as VisitorDbRow | undefined;
  if (!visitorRow) return null;
  const now = Date.now();
  const base = mapVisitor(visitorRow, now);

  const visitRows = db.prepare('SELECT * FROM visits WHERE visitor_id = ? ORDER BY started_at DESC').all(id) as unknown as VisitDbRow[];
  const pageviewRows = db.prepare('SELECT * FROM pageviews WHERE visitor_id = ? ORDER BY created_at ASC, id ASC').all(id) as unknown as PageviewDbRow[];
  const pageviewsByVisit = new Map<string, PageviewRow[]>();
  for (const row of pageviewRows) {
    const list = pageviewsByVisit.get(row.visit_id) ?? [];
    list.push({
      id: row.id,
      visitId: row.visit_id,
      path: row.path,
      title: row.title,
      durationSeconds: row.duration_seconds,
      createdAt: row.created_at,
    });
    pageviewsByVisit.set(row.visit_id, list);
  }

  const visits = visitRows.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    lastSeen: row.last_seen,
    durationSeconds: row.duration_seconds,
    landingPage: row.landing_page,
    exitPage: row.exit_page,
    pageviewsCount: row.pageviews_count,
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

  const eventRows = db
    .prepare('SELECT id, type, label, path, created_at FROM events WHERE visitor_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(id) as Array<{ id: number; type: string; label: string; path: string; created_at: string }>;
  const events: VisitorEvent[] = eventRows.map((row) => ({ id: row.id, type: row.type, label: row.label, path: row.path, createdAt: row.created_at }));

  const messageRows = db.prepare('SELECT * FROM messages WHERE visitor_id = ? ORDER BY created_at DESC').all(id) as unknown as MessageDbRow[];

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

function getMessageCounts(): Record<'all' | MessageStatus, number> {
  const rows = db.prepare('SELECT status, COUNT(*) AS c FROM messages GROUP BY status').all() as Array<{ status: string; c: number }>;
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

export function listMessages(options: MessageListOptions): MessageListResponse {
  const where: string[] = [];
  const params: Array<string | number> = [];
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
  const total = countRows(`SELECT COUNT(*) AS c FROM messages ${whereSql}`, ...params);
  const offset = (options.page - 1) * options.limit;
  const rows = db
    .prepare(`SELECT * FROM messages ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params, options.limit, offset) as unknown as MessageDbRow[];
  return { items: rows.map((row) => mapMessage(row)), total, page: options.page, limit: options.limit, counts: getMessageCounts() };
}

export function getUnreadMessages(): number {
  return countRows("SELECT COUNT(*) AS c FROM messages WHERE status = 'new'");
}

export function getRecentMessages(limit = 4): MessageRow[] {
  const rows = db.prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT ?').all(limit) as unknown as MessageDbRow[];
  return rows.map((row) => mapMessage(row));
}

interface PeriodStats {
  visitors: number;
  sessions: number;
  pageviews: number;
  messages: number;
  avgDurationSeconds: number;
}

function getPeriodStats(startIso: string, endIso?: string): PeriodStats {
  const range = endIso ? '>= ? AND started_at < ?' : '>= ?';
  const rangeCreated = endIso ? '>= ? AND created_at < ?' : '>= ?';
  const args = endIso ? [startIso, endIso] : [startIso];
  const visitors = countRows(`SELECT COUNT(DISTINCT visitor_id) AS c FROM visits WHERE started_at ${range}`, ...args);
  const sessions = countRows(`SELECT COUNT(*) AS c FROM visits WHERE started_at ${range}`, ...args);
  const pageviews = countRows(`SELECT COUNT(*) AS c FROM pageviews WHERE created_at ${rangeCreated}`, ...args);
  const messages = countRows(`SELECT COUNT(*) AS c FROM messages WHERE created_at ${rangeCreated}`, ...args);
  const avgRow = db.prepare(`SELECT COALESCE(AVG(duration_seconds), 0) AS a FROM visits WHERE started_at ${range}`).get(...args) as { a: number };
  return { visitors, sessions, pageviews, messages, avgDurationSeconds: Math.round(Number(avgRow.a) || 0) };
}

const dayFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function getOverview(days: number): OverviewData {
  const nowMs = Date.now();
  const sinceIso = new Date(nowMs - days * DAY_MS).toISOString();
  const prevSinceIso = new Date(nowMs - days * 2 * DAY_MS).toISOString();

  const current = getPeriodStats(sinceIso);
  const previous = getPeriodStats(prevSinceIso, sinceIso);

  const seriesStart = new Date(Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate() - (days - 1))).toISOString();
  const visitDays = db
    .prepare("SELECT substr(started_at, 1, 10) AS day, COUNT(*) AS sessions, COUNT(DISTINCT visitor_id) AS visitors FROM visits WHERE started_at >= ? GROUP BY day")
    .all(seriesStart) as Array<{ day: string; sessions: number; visitors: number }>;
  const pageviewDays = db
    .prepare('SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS c FROM pageviews WHERE created_at >= ? GROUP BY day')
    .all(seriesStart) as Array<{ day: string; c: number }>;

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

  const sources = (
    db.prepare('SELECT source AS label, COUNT(*) AS count FROM visits WHERE started_at >= ? GROUP BY source ORDER BY count DESC LIMIT 6').all(sinceIso) as Array<{
      label: string;
      count: number;
    }>
  ).map((row) => ({ label: row.label || 'Direct', count: Number(row.count) }));

  const pages = (
    db.prepare('SELECT path AS label, COUNT(*) AS count FROM pageviews WHERE created_at >= ? GROUP BY path ORDER BY count DESC LIMIT 6').all(sinceIso) as Array<{
      label: string;
      count: number;
    }>
  ).map((row) => ({ label: row.label || '/', count: Number(row.count) }));

  const devices = (
    db.prepare("SELECT CASE WHEN device <> '' THEN device ELSE 'Inconnu' END AS label, COUNT(*) AS count FROM visits WHERE started_at >= ? GROUP BY label ORDER BY count DESC LIMIT 6").all(sinceIso) as Array<{
      label: string;
      count: number;
    }>
  ).map((row) => ({ label: row.label, count: Number(row.count) }));

  const locations = (
    db
      .prepare(
        `SELECT CASE WHEN city <> '' AND country <> '' THEN city || ', ' || country WHEN country <> '' THEN country ELSE city END AS label, COUNT(*) AS count
         FROM visits WHERE started_at >= ? AND (city <> '' OR country <> '') GROUP BY label ORDER BY count DESC LIMIT 6`
      )
      .all(sinceIso) as Array<{ label: string; count: number }>
  ).map((row) => ({ label: row.label, count: Number(row.count) }));

  const liveVisitors = getLiveVisitors(nowMs);
  const liveCount = countLiveVisitors(nowMs);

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
    recentVisitors: getRecentVisitors(5, nowMs),
    recentMessages: getRecentMessages(4),
    unreadMessages: getUnreadMessages(),
  };
}

export function getPulse(): PulseData {
  const now = new Date();
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  return {
    live: countLiveVisitors(now.getTime()),
    unreadMessages: getUnreadMessages(),
    newMessagesToday: countRows('SELECT COUNT(*) AS c FROM messages WHERE created_at >= ?', startOfDay),
  };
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

export function exportVisitorsCsv(): string {
  const visitors = getVisitorsForExport();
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

export function exportMessagesCsv(): string {
  const rows = db.prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC').all() as unknown as MessageDbRow[];
  return toCsv(
    ['ID', 'Statut', 'Nom', 'Email', 'Entreprise', 'Sujet', 'Message', 'Reçu le', 'Lu le', 'Répondu le'],
    rows.map((row) => [
      row.id,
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

export { getMessageDbRow };