import type { Request } from 'express';
import type { z } from 'zod';
import { uuid } from './crypto';
import { db, getVisitorDbRow, transaction } from './db';
import { getClientIp, hashIp } from './request';
import type { trackEventSchema, trackHeartbeatSchema, trackPageviewSchema, trackSessionSchema } from './schemas';
import {
  classifySource,
  cleanReferrer,
  parseUserAgent,
  resolveLocation,
  sanitizeLanguage,
  sanitizeScreen,
  sanitizeTimezone,
} from './visitor-utils';

type TrackSessionInput = z.infer<typeof trackSessionSchema>;
type TrackPageviewInput = z.infer<typeof trackPageviewSchema>;
type TrackHeartbeatInput = z.infer<typeof trackHeartbeatSchema>;
type TrackEventInput = z.infer<typeof trackEventSchema>;

export type TrackSessionResult =
  | { tracked: false }
  | { tracked: true; visitorId: string; visitId: string; pageviewId: number };

function safeDurationSince(startIso: string, nowMs: number, capSeconds = 14400): number {
  const start = Date.parse(startIso);
  if (!Number.isFinite(start)) return 0;
  return Math.max(0, Math.min(capSeconds, Math.floor((nowMs - start) / 1000)));
}

export function trackSession(input: TrackSessionInput, req: Request): TrackSessionResult {
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 500);
  const parsed = parseUserAgent(userAgent);
  if (parsed.isBot) return { tracked: false };

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const visitorId = input.visitorId || uuid();
  const visitId = uuid();
  const timezone = sanitizeTimezone(input.timezone);
  const headerLanguage = String(req.headers['accept-language'] || '').split(',')[0]?.trim() || '';
  const language = sanitizeLanguage(input.language) || sanitizeLanguage(headerLanguage);
  const location = resolveLocation(req, timezone);
  const referrer = cleanReferrer(input.referrer);
  const source = classifySource(referrer, input.utmSource, req);
  const screen = sanitizeScreen(input.screen);
  const ipHash = hashIp(getClientIp(req));

  try {
    const pageviewId = transaction(() => {
      const existing = db
        .prepare('SELECT country, city, timezone, language, device, browser, os FROM visitors WHERE id = ?')
        .get(visitorId) as
        | { country: string; city: string; timezone: string; language: string; device: string; browser: string; os: string }
        | undefined;

      if (existing) {
        db.prepare(
          `UPDATE visitors SET
             last_seen = ?, country = ?, city = ?, timezone = ?, language = ?,
             device = ?, browser = ?, os = ?, visits_count = visits_count + 1, pageviews_count = pageviews_count + 1
           WHERE id = ?`
        ).run(
          nowIso,
          location.country || existing.country,
          location.city || existing.city,
          timezone || existing.timezone,
          language || existing.language,
          parsed.device,
          parsed.browser,
          parsed.os,
          visitorId
        );
      } else {
        db.prepare(
          `INSERT INTO visitors (id, first_seen, last_seen, country, city, timezone, language, device, browser, os, referrer, source, visits_count, pageviews_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
        ).run(
          visitorId,
          nowIso,
          nowIso,
          location.country,
          location.city,
          timezone,
          language,
          parsed.device,
          parsed.browser,
          parsed.os,
          referrer,
          source
        );
      }

      db.prepare(
        `INSERT INTO visits (id, visitor_id, started_at, last_seen, duration_seconds, landing_page, exit_page, pageviews_count, referrer, source, medium, campaign, device, browser, os, country, city, timezone, language, screen, user_agent, ip_hash)
         VALUES (?, ?, ?, ?, 0, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        visitId,
        visitorId,
        nowIso,
        nowIso,
        input.path,
        input.path,
        referrer,
        source,
        input.utmMedium.slice(0, 100),
        input.utmCampaign.slice(0, 100),
        parsed.device,
        parsed.browser,
        parsed.os,
        location.country,
        location.city,
        timezone,
        language,
        screen,
        userAgent,
        ipHash
      );

      const inserted = db
        .prepare('INSERT INTO pageviews (visitor_id, visit_id, path, title, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(visitorId, visitId, input.path, input.title, nowIso);
      return Number(inserted.lastInsertRowid);
    });

    return { tracked: true, visitorId, visitId, pageviewId };
  } catch (error) {
    console.error('[tracking] session refusée', error instanceof Error ? error.message : 'erreur inconnue');
    return { tracked: false };
  }
}

export function trackPageview(input: TrackPageviewInput): { pageviewId: number } | null {
  const visit = db.prepare('SELECT visitor_id, started_at FROM visits WHERE id = ?').get(input.visitId) as
    | { visitor_id: string; started_at: string }
    | undefined;
  if (!visit || visit.visitor_id !== input.visitorId) return null;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const duration = safeDurationSince(visit.started_at, nowMs);

  const pageviewId = transaction(() => {
    const inserted = db
      .prepare('INSERT INTO pageviews (visitor_id, visit_id, path, title, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(input.visitorId, input.visitId, input.path, input.title, nowIso);
    db.prepare(
      'UPDATE visits SET last_seen = ?, exit_page = ?, pageviews_count = pageviews_count + 1, duration_seconds = MAX(duration_seconds, ?) WHERE id = ?'
    ).run(nowIso, input.path, duration, input.visitId);
    db.prepare('UPDATE visitors SET last_seen = ?, pageviews_count = pageviews_count + 1 WHERE id = ?').run(nowIso, input.visitorId);
    return Number(inserted.lastInsertRowid);
  });

  return { pageviewId };
}

export function trackHeartbeat(input: TrackHeartbeatInput): boolean {
  const visit = db.prepare('SELECT visitor_id, started_at FROM visits WHERE id = ?').get(input.visitId) as
    | { visitor_id: string; started_at: string }
    | undefined;
  if (!visit || visit.visitor_id !== input.visitorId) return false;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const duration = safeDurationSince(visit.started_at, nowMs);

  transaction(() => {
    db.prepare('UPDATE visits SET last_seen = ?, duration_seconds = MAX(duration_seconds, ?) WHERE id = ?').run(nowIso, duration, input.visitId);
    db.prepare('UPDATE visitors SET last_seen = ? WHERE id = ?').run(nowIso, input.visitorId);
    if (input.pageviewId) {
      const pageview = db
        .prepare('SELECT created_at FROM pageviews WHERE id = ? AND visitor_id = ? AND visit_id = ?')
        .get(input.pageviewId, input.visitorId, input.visitId) as { created_at: string } | undefined;
      if (pageview) {
        const pageviewDuration = safeDurationSince(pageview.created_at, nowMs);
        db.prepare('UPDATE pageviews SET duration_seconds = MAX(duration_seconds, ?) WHERE id = ?').run(pageviewDuration, input.pageviewId);
      }
    }
  });
  return true;
}

export function trackEvent(input: TrackEventInput): boolean {
  const visitor = getVisitorDbRow(input.visitorId);
  if (!visitor) return false;
  let visitId: string | null = null;
  if (input.visitId) {
    const visit = db.prepare('SELECT id FROM visits WHERE id = ? AND visitor_id = ?').get(input.visitId, input.visitorId) as { id: string } | undefined;
    visitId = visit ? visit.id : null;
  }
  db.prepare('INSERT INTO events (visitor_id, visit_id, type, label, path, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    input.visitorId,
    visitId,
    input.type,
    input.label,
    input.path,
    new Date().toISOString()
  );
  return true;
}

export function resolveVisitorForContact(visitorId: string | null | undefined, email: string): string | null {
  if (visitorId) {
    const existing = db.prepare('SELECT id FROM visitors WHERE id = ?').get(visitorId) as { id: string } | undefined;
    if (existing) return existing.id;
  }
  const byEmail = db.prepare('SELECT id FROM visitors WHERE email <> \'\' AND lower(email) = lower(?) ORDER BY first_seen ASC LIMIT 1').get(email) as
    | { id: string }
    | undefined;
  return byEmail ? byEmail.id : null;
}

export function identifyVisitor(visitorId: string, info: { name: string; email: string; company: string }): void {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE visitors SET
       name = ?, email = ?, company = CASE WHEN ? <> '' THEN ? ELSE company END, identified_at = COALESCE(identified_at, ?), last_seen = ?
     WHERE id = ?`
  ).run(info.name, info.email, info.company, info.company, now, now, visitorId);
}

export function deleteVisitor(visitorId: string): boolean {
  const result = db.prepare('DELETE FROM visitors WHERE id = ?').run(visitorId);
  return Number(result.changes) > 0;
}

export function purgeOldData(days: number): { visits: number; pageviews: number; events: number; visitors: number } {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  return transaction(() => {
    const events = Number(db.prepare('DELETE FROM events WHERE created_at < ?').run(cutoff).changes);
    const pageviews = Number(db.prepare('DELETE FROM pageviews WHERE created_at < ?').run(cutoff).changes);
    const visits = Number(db.prepare('DELETE FROM visits WHERE last_seen < ?').run(cutoff).changes);
    const visitors = Number(
      db
        .prepare(
          `DELETE FROM visitors
           WHERE email = ''
             AND id NOT IN (SELECT DISTINCT visitor_id FROM visits)
             AND id NOT IN (SELECT DISTINCT visitor_id FROM messages WHERE visitor_id IS NOT NULL)`
        )
        .run().changes
    );
    return { visits, pageviews, events, visitors };
  });
}