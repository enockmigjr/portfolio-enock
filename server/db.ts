import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client, type InStatement, type ResultSet } from '@libsql/client';
import { config } from './config';
import { hashPassword, randomToken } from './crypto';
import { DEFAULT_SETTINGS, SEED_EDUCATIONS, SEED_EXPERIENCES, SEED_PROJECTS, SEED_SKILLS } from './seed-data';
import type {
  ContentPayload,
  CoverTheme,
  Education,
  Experience,
  MessageRow,
  MessageStatus,
  Project,
  Settings,
  Skill,
  VisitorRow,
} from '../shared/types';

export type SqlValue = string | number | null;
export type SqlArgs = SqlValue[];

/**
 * Client libSQL unique :
 * - en local et dans les tests : fichier SQLite (`file:…`) via le pilote natif ;
 * - en production (Vercel) : base Turso distante (`libsql://…`) avec jeton d'authentification.
 */
export const client: Client = createClient(
  config.isRemoteDb
    ? { url: config.dbUrl, authToken: config.tursoAuthToken || undefined }
    : { url: config.dbUrl }
);

// Le pilote fichier local ne supporte pas les écritures concurrentes sur une même connexion :
// on sérialise les opérations locales. En distant, chaque requête HTTP est indépendante.
let localQueue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
  if (config.isRemoteDb) return task();
  const run = localQueue.then(task, task);
  localQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export async function execute(sql: string, args: SqlArgs = []): Promise<ResultSet> {
  return serialized(() => client.execute({ sql, args }));
}

export async function all<T>(sql: string, args: SqlArgs = []): Promise<T[]> {
  const result = await execute(sql, args);
  return result.rows as unknown as T[];
}

export async function get<T>(sql: string, args: SqlArgs = []): Promise<T | undefined> {
  const rows = await all<T>(sql, args);
  return rows[0];
}

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

function toRunResult(result: ResultSet): RunResult {
  return { changes: Number(result.rowsAffected ?? 0), lastInsertRowid: Number(result.lastInsertRowid ?? 0) };
}

export async function run(sql: string, args: SqlArgs = []): Promise<RunResult> {
  return toRunResult(await execute(sql, args));
}

export async function batchWrite(statements: InStatement[]): Promise<void> {
  if (statements.length === 0) return;
  await serialized(() => client.batch(statements, 'write'));
}

export interface DbTx {
  execute(sql: string, args?: SqlArgs): Promise<ResultSet>;
  all<T>(sql: string, args?: SqlArgs): Promise<T[]>;
  get<T>(sql: string, args?: SqlArgs): Promise<T | undefined>;
  run(sql: string, args?: SqlArgs): Promise<RunResult>;
}

export async function transaction<T>(fn: (tx: DbTx) => Promise<T>): Promise<T> {
  return serialized(async () => {
    const tx = await client.transaction('write');
    const wrap: DbTx = {
      execute: (sql, args = []) => tx.execute({ sql, args }),
      all: async <R>(sql: string, args: SqlArgs = []) => (await tx.execute({ sql, args })).rows as unknown as R[],
      get: async <R>(sql: string, args: SqlArgs = []) => {
        const result = await tx.execute({ sql, args });
        return result.rows[0] as unknown as R | undefined;
      },
      run: async (sql, args = []) => toRunResult(await tx.execute({ sql, args })),
    };
    try {
      const result = await fn(wrap);
      await tx.commit();
      return result;
    } catch (error) {
      try {
        await tx.rollback();
      } catch {
        // Transaction déjà annulée ou connexion fermée.
      }
      throw error;
    } finally {
      tx.close();
    }
  });
}

export function closeDatabase(): void {
  try {
    client.close();
  } catch {
    // Déjà fermé.
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT 'Enock',
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS experiences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  company TEXT NOT NULL,
  period TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  bullets TEXT NOT NULL DEFAULT '[]',
  tags TEXT NOT NULL DEFAULT '[]',
  current INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS educations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  degree TEXT NOT NULL,
  school TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  client TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  challenge TEXT NOT NULL DEFAULT '',
  approach TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '[]',
  tags TEXT NOT NULL DEFAULT '[]',
  cover TEXT NOT NULL DEFAULT 'acid',
  featured INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  identified_at TEXT,
  note TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  browser TEXT NOT NULL DEFAULT '',
  os TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Direct',
  visits_count INTEGER NOT NULL DEFAULT 0,
  pageviews_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  landing_page TEXT NOT NULL DEFAULT '/',
  exit_page TEXT NOT NULL DEFAULT '/',
  pageviews_count INTEGER NOT NULL DEFAULT 0,
  referrer TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Direct',
  medium TEXT NOT NULL DEFAULT '',
  campaign TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  browser TEXT NOT NULL DEFAULT '',
  os TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  screen TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  ip_hash TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS pageviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_id TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  visit_id TEXT NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_id TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  visit_id TEXT REFERENCES visits(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visitor_id TEXT REFERENCES visitors(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  read_at TEXT,
  replied_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_visits_visitor ON visits(visitor_id);
CREATE INDEX IF NOT EXISTS idx_visits_started ON visits(started_at);
CREATE INDEX IF NOT EXISTS idx_visits_last_seen ON visits(last_seen);
CREATE INDEX IF NOT EXISTS idx_pageviews_visit ON pageviews(visit_id);
CREATE INDEX IF NOT EXISTS idx_pageviews_visitor ON pageviews(visitor_id);
CREATE INDEX IF NOT EXISTS idx_pageviews_created ON pageviews(created_at);
CREATE INDEX IF NOT EXISTS idx_events_visitor ON events(visitor_id);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_visitors_last_seen ON visitors(last_seen);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires_at);
`;

// Le sel est chargé une fois au démarrage (initDatabase) pour que le hachage des IP reste synchrone.
let analyticsSaltCache: string | null = null;

export function getAnalyticsSalt(): string {
  if (config.analyticsSalt) return config.analyticsSalt;
  if (!analyticsSaltCache) analyticsSaltCache = randomToken(32);
  return analyticsSaltCache;
}

async function ensureAnalyticsSalt(): Promise<void> {
  if (config.analyticsSalt) {
    analyticsSaltCache = config.analyticsSalt;
    return;
  }
  let stored = await get<{ value: string }>('SELECT value FROM meta WHERE key = ?', ['analytics_salt']);
  if (!stored) {
    await run('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', ['analytics_salt', randomToken(32)]);
    stored = await get<{ value: string }>('SELECT value FROM meta WHERE key = ?', ['analytics_salt']);
  }
  analyticsSaltCache = stored?.value ?? randomToken(32);
}

export function mergeSettings(partial: Partial<Settings> | null | undefined): Settings {
  const base = structuredClone(DEFAULT_SETTINGS);
  if (!partial || typeof partial !== 'object') return base;
  const merged: Settings = { ...base, ...partial };
  merged.bigPillars = Array.isArray(partial.bigPillars) && partial.bigPillars.length > 0
    ? partial.bigPillars.map((pillar) => ({
        title: typeof pillar?.title === 'string' && pillar.title.trim() ? pillar.title : 'Nouveau pilier',
        text: typeof pillar?.text === 'string' ? pillar.text : '',
      }))
    : base.bigPillars;
  return merged;
}

export async function getSettings(): Promise<Settings> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'site'");
  if (!row) return structuredClone(DEFAULT_SETTINGS);
  try {
    return mergeSettings(JSON.parse(row.value) as Partial<Settings>);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const now = new Date().toISOString();
  await run(
    "INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    [JSON.stringify(settings), now]
  );
  return getSettings();
}
interface ExperienceRow {
  id: number;
  role: string;
  company: string;
  period: string;
  location: string;
  summary: string;
  bullets: string;
  tags: string;
  current: number;
  sort_order: number;
}

interface ProjectRow {
  id: number;
  slug: string;
  title: string;
  category: string;
  year: string;
  client: string;
  summary: string;
  challenge: string;
  approach: string;
  details: string;
  tags: string;
  cover: string;
  featured: number;
  published: number;
  sort_order: number;
  updated_at: string;
}

interface SkillRow {
  id: number;
  name: string;
  category: string;
  description: string;
  sort_order: number;
}

interface EducationRow {
  id: number;
  degree: string;
  school: string;
  location: string;
  period: string;
  description: string;
  sort_order: number;
}

export interface VisitorDbRow {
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

export interface MessageDbRow {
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

export interface AdminDbRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
}

function parseJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

const COVER_THEMES: CoverTheme[] = ['acid', 'flame', 'bone', 'cobalt', 'ink'];

export function mapExperience(row: ExperienceRow): Experience {
  return {
    id: Number(row.id),
    role: row.role,
    company: row.company,
    period: row.period,
    location: row.location,
    summary: row.summary,
    bullets: parseJsonArray(row.bullets),
    tags: parseJsonArray(row.tags),
    current: Boolean(row.current),
    sortOrder: Number(row.sort_order),
  };
}

export function mapProject(row: ProjectRow): Project {
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    category: row.category,
    year: row.year,
    client: row.client,
    summary: row.summary,
    challenge: row.challenge,
    approach: row.approach,
    details: parseJsonArray(row.details),
    tags: parseJsonArray(row.tags),
    cover: (COVER_THEMES.includes(row.cover as CoverTheme) ? row.cover : 'acid') as CoverTheme,
    featured: Boolean(row.featured),
    published: Boolean(row.published),
    sortOrder: Number(row.sort_order),
    updatedAt: row.updated_at,
  };
}

export function mapSkill(row: SkillRow): Skill {
  return { id: Number(row.id), name: row.name, category: row.category, description: row.description, sortOrder: Number(row.sort_order) };
}

export function mapEducation(row: EducationRow): Education {
  return {
    id: Number(row.id),
    degree: row.degree,
    school: row.school,
    location: row.location,
    period: row.period,
    description: row.description,
    sortOrder: Number(row.sort_order),
  };
}

export function mapVisitor(row: VisitorDbRow, now = Date.now()): VisitorRow {
  const lastSeenMs = Date.parse(row.last_seen);
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    company: row.company,
    identifiedAt: row.identified_at,
    note: row.note,
    city: row.city,
    country: row.country,
    timezone: row.timezone,
    language: row.language,
    device: row.device,
    browser: row.browser,
    os: row.os,
    source: row.source,
    referrer: row.referrer,
    firstSeen: row.first_seen,
    lastSeen: row.last_seen,
    visitsCount: Number(row.visits_count),
    pageviewsCount: Number(row.pageviews_count),
    isLive: Number.isFinite(lastSeenMs) && now - lastSeenMs <= config.liveWindowMs,
  };
}

export function mapMessage(row: MessageDbRow): MessageRow {
  return {
    id: Number(row.id),
    visitorId: row.visitor_id,
    name: row.name,
    email: row.email,
    company: row.company,
    subject: row.subject,
    message: row.message,
    status: (['new', 'read', 'replied', 'archived'].includes(row.status) ? row.status : 'new') as MessageStatus,
    createdAt: row.created_at,
    readAt: row.read_at,
    repliedAt: row.replied_at,
  };
}

export async function listExperiences(): Promise<Experience[]> {
  const rows = await all<ExperienceRow>('SELECT * FROM experiences ORDER BY sort_order ASC, id ASC');
  return rows.map(mapExperience);
}

export async function listSkills(): Promise<Skill[]> {
  const rows = await all<SkillRow>('SELECT * FROM skills ORDER BY sort_order ASC, id ASC');
  return rows.map(mapSkill);
}

export async function listEducations(): Promise<Education[]> {
  const rows = await all<EducationRow>('SELECT * FROM educations ORDER BY sort_order ASC, id ASC');
  return rows.map(mapEducation);
}

export async function listProjects(includeUnpublished = false): Promise<Project[]> {
  const sql = includeUnpublished
    ? 'SELECT * FROM projects ORDER BY sort_order ASC, id ASC'
    : 'SELECT * FROM projects WHERE published = 1 ORDER BY sort_order ASC, id ASC';
  const rows = await all<ProjectRow>(sql);
  return rows.map(mapProject);
}

export async function getPublicContent(): Promise<ContentPayload> {
  const [settings, experiences, projects, skills, educations] = await Promise.all([
    getSettings(),
    listExperiences(),
    listProjects(false),
    listSkills(),
    listEducations(),
  ]);
  return { settings, experiences, projects, skills, educations };
}

export type ReorderTable = 'experiences' | 'projects' | 'skills' | 'educations';

export async function reorder(table: ReorderTable, ids: number[]): Promise<void> {
  await batchWrite(ids.map((id, index) => ({ sql: `UPDATE ${table} SET sort_order = ? WHERE id = ?`, args: [index + 1, id] })));
}
let initPromise: Promise<void> | null = null;

/** Initialise le schéma, le contenu de départ et le compte admin (idempotent, sûr en serverless). */
export function initDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = initialize().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

async function initialize(): Promise<void> {
  if (!config.isRemoteDb) {
    fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  }

  if (config.isRemoteDb) {
    // Turso (serveur libSQL) applique déjà les clés étrangères côté serveur et refuse certains PRAGMA.
    await client.executeMultiple(SCHEMA);
  } else {
    await serialized(async () => {
      await client.execute('PRAGMA foreign_keys = ON;');
      await client.execute('PRAGMA busy_timeout = 5000;');
      await client.execute('PRAGMA journal_mode = WAL;');
      await client.executeMultiple(SCHEMA);
    });
  }

  const now = new Date().toISOString();
  const seeded = await get<{ value: string }>('SELECT value FROM meta WHERE key = ?', ['seed_version']);
  if (seeded?.value !== '1') {
    await transaction(async (tx) => {
      // Double vérification dans la transaction : deux démarrages simultanés ne peuvent pas semer deux fois.
      const insideSeed = await tx.get<{ value: string }>('SELECT value FROM meta WHERE key = ?', ['seed_version']);
      if (insideSeed?.value === '1') return;
      const nowIso = new Date().toISOString();

      const existingSettings = await tx.get<{ key: string }>("SELECT key FROM settings WHERE key = 'site'");
      if (!existingSettings) {
        await tx.run("INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?)", [JSON.stringify(DEFAULT_SETTINGS), nowIso]);
      }

      const expCount = await tx.get<{ count: number }>('SELECT COUNT(*) AS count FROM experiences');
      if (Number(expCount?.count ?? 0) === 0) {
        for (const item of SEED_EXPERIENCES) {
          await tx.run(
            'INSERT INTO experiences (role, company, period, location, summary, bullets, tags, current, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [item.role, item.company, item.period, item.location, item.summary, JSON.stringify(item.bullets), JSON.stringify(item.tags), item.current, item.sortOrder, nowIso, nowIso]
          );
        }
      }

      const skillCount = await tx.get<{ count: number }>('SELECT COUNT(*) AS count FROM skills');
      if (Number(skillCount?.count ?? 0) === 0) {
        for (const item of SEED_SKILLS) {
          await tx.run('INSERT INTO skills (name, category, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [item.name, item.category, item.description, item.sortOrder, nowIso, nowIso]);
        }
      }

      const eduCount = await tx.get<{ count: number }>('SELECT COUNT(*) AS count FROM educations');
      if (Number(eduCount?.count ?? 0) === 0) {
        for (const item of SEED_EDUCATIONS) {
          await tx.run('INSERT INTO educations (degree, school, location, period, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [item.degree, item.school, item.location, item.period, item.description, item.sortOrder, nowIso, nowIso]);
        }
      }

      const projectCount = await tx.get<{ count: number }>('SELECT COUNT(*) AS count FROM projects');
      if (Number(projectCount?.count ?? 0) === 0) {
        for (const item of SEED_PROJECTS) {
          await tx.run(
            'INSERT INTO projects (slug, title, category, year, client, summary, challenge, approach, details, tags, cover, featured, published, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [item.slug, item.title, item.category, item.year, item.client, item.summary, item.challenge, item.approach, JSON.stringify(item.details), JSON.stringify(item.tags), item.cover, item.featured, item.published, item.sortOrder, nowIso, nowIso]
          );
        }
      }

      await tx.run("INSERT INTO meta (key, value) VALUES ('seed_version', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value", []);
    });
  }

  const adminCount = await get<{ count: number }>('SELECT COUNT(*) AS count FROM admin_users');
  if (Number(adminCount?.count ?? 0) === 0) {
    const inserted = await run(
      "INSERT INTO admin_users (name, email, password_hash, created_at, updated_at) SELECT 'Enock', ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM admin_users)",
      [config.adminEmail, hashPassword(config.adminPassword), now, now]
    );
    if (inserted.changes > 0) {
      console.log(`[admin] Compte administrateur initial créé : ${config.adminEmail}`);
    }
  }

  await ensureAnalyticsSalt();
  await run('DELETE FROM admin_sessions WHERE expires_at < ?', [now]);
}

export async function getAdminByEmail(email: string): Promise<AdminDbRow | undefined> {
  return get<AdminDbRow>('SELECT id, name, email, password_hash FROM admin_users WHERE email = ? COLLATE NOCASE', [email.trim().toLowerCase()]);
}

export async function getAdminById(id: number): Promise<AdminDbRow | undefined> {
  return get<AdminDbRow>('SELECT id, name, email, password_hash FROM admin_users WHERE id = ?', [id]);
}

export async function getVisitorDbRow(id: string): Promise<VisitorDbRow | undefined> {
  return get<VisitorDbRow>('SELECT * FROM visitors WHERE id = ?', [id]);
}

export async function getMessageDbRow(id: number): Promise<MessageDbRow | undefined> {
  return get<MessageDbRow>('SELECT * FROM messages WHERE id = ?', [id]);
}