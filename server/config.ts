import path from 'node:path';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Pas de fichier .env : les variables d'environnement (ou les valeurs par défaut) suffisent.
}

const root = process.cwd();
const rawDbPath = process.env.DATABASE_PATH || path.join('data', 'portfolio.db');
const dbPath = path.isAbsolute(rawDbPath) ? rawDbPath : path.join(root, rawDbPath);
const remoteDatabaseUrl = (process.env.TURSO_DATABASE_URL || '').trim();
const isRemoteDb = Boolean(remoteDatabaseUrl);

export const config = {
  root,
  port: Number(process.env.PORT) || 3001,
  dbPath,
  /** URL libSQL : `libsql://…` (Turso) en production, `file:…` en local et dans les tests. */
  dbUrl: isRemoteDb ? remoteDatabaseUrl : `file:${dbPath.replace(/\\/g, '/')}`,
  isRemoteDb,
  tursoAuthToken: (process.env.TURSO_AUTH_TOKEN || '').trim(),
  distDir: path.join(root, 'dist'),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@enock.dev').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Big2027!Enock',
  adminCookie: 'emj_admin',
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  analyticsSalt: process.env.ANALYTICS_SALT || '',
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  liveWindowMs: 2 * 60 * 1000,
};