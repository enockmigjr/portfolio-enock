import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
import fs from 'node:fs';
import path from 'node:path';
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

if (config.dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
}

export const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');
if (config.dbPath !== ':memory:') {
  db.exec('PRAGMA journal_mode = WAL;');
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

export function transaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function getMeta(key: string): string | null {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

function setMeta(key: string, value: string): void {
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

export function getAnalyticsSalt(): string {
  if (config.analyticsSalt) return config.analyticsSalt;
  let salt = getMeta('analytics_salt');
  if (!salt) {
    salt = randomToken(32);
    setMeta('analytics_salt', salt);
  }
  return salt;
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

export function getSettings(): Settings {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'site'").get() as { value: string } | undefined;
  if (!row) return structuredClone(DEFAULT_SETTINGS);
  try {
    return mergeSettings(JSON.parse(row.value) as Partial<Settings>);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: Settings): Settings {
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  ).run(JSON.stringify(settings), now);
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

interface VisitorDbRow {
  id: string;
  name: string;
  email: string;
  company: string;
  identified_at: string | null;
  note: string;
  city: string;
  country: string;
  timezone: string;
  language: string;
  device: string;
  browser: string;
  os: string;
  source: string;
  referrer: string;
  first_seen: string;
  last_seen: string;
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
    id: row.id,
    role: row.role,
    company: row.company,
    period: row.period,
    location: row.location,
    summary: row.summary,
    bullets: parseJsonArray(row.bullets),
    tags: parseJsonArray(row.tags),
    current: Boolean(row.current),
    sortOrder: row.sort_order,
  };
}

export function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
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
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

export function mapSkill(row: SkillRow): Skill {
  return { id: row.id, name: row.name, category: row.category, description: row.description, sortOrder: row.sort_order };
}

export function mapEducation(row: EducationRow): Education {
  return {
    id: row.id,
    degree: row.degree,
    school: row.school,
    location: row.location,
    period: row.period,
    description: row.description,
    sortOrder: row.sort_order,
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
    visitsCount: row.visits_count,
    pageviewsCount: row.pageviews_count,
    isLive: Number.isFinite(lastSeenMs) && now - lastSeenMs <= config.liveWindowMs,
  };
}

export function mapMessage(row: MessageDbRow): MessageRow {
  return {
    id: row.id,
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

export function listExperiences(): Experience[] {
  const rows = db.prepare('SELECT * FROM experiences ORDER BY sort_order ASC, id ASC').all() as unknown as ExperienceRow[];
  return rows.map(mapExperience);
}

export function listSkills(): Skill[] {
  const rows = db.prepare('SELECT * FROM skills ORDER BY sort_order ASC, id ASC').all() as unknown as SkillRow[];
  return rows.map(mapSkill);
}

export function listEducations(): Education[] {
  const rows = db.prepare('SELECT * FROM educations ORDER BY sort_order ASC, id ASC').all() as unknown as EducationRow[];
  return rows.map(mapEducation);
}

export function listProjects(includeUnpublished = false): Project[] {
  const sql = includeUnpublished
    ? 'SELECT * FROM projects ORDER BY sort_order ASC, id ASC'
    : 'SELECT * FROM projects WHERE published = 1 ORDER BY sort_order ASC, id ASC';
  const rows = db.prepare(sql).all() as unknown as ProjectRow[];
  return rows.map(mapProject);
}

export function getPublicContent(): ContentPayload {
  return {
    settings: getSettings(),
    experiences: listExperiences(),
    projects: listProjects(false),
    skills: listSkills(),
    educations: listEducations(),
  };
}

export type ReorderTable = 'experiences' | 'projects' | 'skills' | 'educations';

export function reorder(table: ReorderTable, ids: number[]): void {
  transaction(() => {
    const statement = db.prepare(`UPDATE ${table} SET sort_order = ? WHERE id = ?`);
    ids.forEach((id, index) => statement.run(index + 1, id));
  });
}

export function initDatabase(): void {
  db.exec(SCHEMA);

  const now = new Date().toISOString();
  const seeded = getMeta('seed_version');
  if (seeded !== '1') {
    transaction(() => {
      const existingSettings = db.prepare("SELECT key FROM settings WHERE key = 'site'").get();
      if (!existingSettings) {
        db.prepare("INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?)").run(JSON.stringify(DEFAULT_SETTINGS), now);
      }
      const expCount = (db.prepare('SELECT COUNT(*) AS count FROM experiences').get() as { count: number }).count;
      if (expCount === 0) {
        const stmt = db.prepare(
          'INSERT INTO experiences (role, company, period, location, summary, bullets, tags, current, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const item of SEED_EXPERIENCES) {
          stmt.run(item.role, item.company, item.period, item.location, item.summary, JSON.stringify(item.bullets), JSON.stringify(item.tags), item.current, item.sortOrder, now, now);
        }
      }
      const skillCount = (db.prepare('SELECT COUNT(*) AS count FROM skills').get() as { count: number }).count;
      if (skillCount === 0) {
        const stmt = db.prepare('INSERT INTO skills (name, category, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
        for (const item of SEED_SKILLS) stmt.run(item.name, item.category, item.description, item.sortOrder, now, now);
      }
      const eduCount = (db.prepare('SELECT COUNT(*) AS count FROM educations').get() as { count: number }).count;
      if (eduCount === 0) {
        const stmt = db.prepare('INSERT INTO educations (degree, school, location, period, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        for (const item of SEED_EDUCATIONS) stmt.run(item.degree, item.school, item.location, item.period, item.description, item.sortOrder, now, now);
      }
      const projectCount = (db.prepare('SELECT COUNT(*) AS count FROM projects').get() as { count: number }).count;
      if (projectCount === 0) {
        const stmt = db.prepare(
          'INSERT INTO projects (slug, title, category, year, client, summary, challenge, approach, details, tags, cover, featured, published, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const item of SEED_PROJECTS) {
          stmt.run(item.slug, item.title, item.category, item.year, item.client, item.summary, item.challenge, item.approach, JSON.stringify(item.details), JSON.stringify(item.tags), item.cover, item.featured, item.published, item.sortOrder, now, now);
        }
      }
      setMeta('seed_version', '1');
    });
  }

  const adminCount = (db.prepare('SELECT COUNT(*) AS count FROM admin_users').get() as { count: number }).count;
  if (adminCount === 0) {
    db.prepare('INSERT INTO admin_users (name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(
      'Enock',
      config.adminEmail,
      hashPassword(config.adminPassword),
      now,
      now
    );
    console.log(`[admin] Compte administrateur initial créé : ${config.adminEmail}`);
  }

  getAnalyticsSalt();
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(now);
}

export function getAdminByEmail(email: string): { id: number; name: string; email: string; password_hash: string } | undefined {
  return db.prepare('SELECT id, name, email, password_hash FROM admin_users WHERE email = ? COLLATE NOCASE').get(email.trim().toLowerCase()) as
    | { id: number; name: string; email: string; password_hash: string }
    | undefined;
}

export function getAdminById(id: number): { id: number; name: string; email: string; password_hash: string } | undefined {
  return db.prepare('SELECT id, name, email, password_hash FROM admin_users WHERE id = ?').get(id) as
    | { id: number; name: string; email: string; password_hash: string }
    | undefined;
}

export function getVisitorDbRow(id: string): VisitorDbRow | undefined {
  return db.prepare('SELECT * FROM visitors WHERE id = ?').get(id) as unknown as VisitorDbRow | undefined;
}

export function getMessageDbRow(id: number): MessageDbRow | undefined {
  return db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as unknown as MessageDbRow | undefined;
}