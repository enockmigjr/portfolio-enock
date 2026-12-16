import type { Request } from 'express';
import type { z } from 'zod';
import { uuid } from './crypto';
import { get, getVisitorDbRow, run, transaction, type DbTx } from './db';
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

export async function trackSession(input: TrackSessionInput, req: Request): Promise<TrackSessionResult> {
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
    const pageviewId = await transaction(async (tx) => {
      const existing = await tx.get<{ country: string; city: string; timezone: string; language: string; device: string; browser: string; os: string }>(
        'SELECT country, city, timezone, language, device, browser, os FROM visitors WHERE id = ?',
        [visitorId]
      );

      if (existing) {
        await tx.run(
          `UPDATE visitors SET
             last_seen = ?, country = ?, city = ?, timezone = ?, language = ?,
             device = ?, browser = ?, os = ?, visits_count = visits_count + 1, pageviews_count = pageviews_count + 1
           WHERE id = ?`,
          [
            nowIso,
            location.country || existing.country,
            location.city || existing.city,
            timezone || existing.timezone,
            language || existing.language,
            parsed.device,
            parsed.browser,
            parsed.os,
            visitorId,
          ]
        );
      } else {
        await tx.run(
          `INSERT INTO visitors (id, first_seen, last_seen, country, city, timezone, language, device, browser, os, referrer, source, visits_count, pageviews_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`,
          [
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
            source,
          ]
        );
      }

      await tx.run(
        `INSERT INTO visits (id, visitor_id, started_at, last_seen, duration_seconds, landing_page, exit_page, pageviews_count, referrer, source, medium, campaign, device, browser, os, country, city, timezone, language, screen, user_agent, ip_hash)
         VALUES (?, ?, ?, ?, 0, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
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
          ipHash,
        ]
      );

      const inserted = await tx.run('INSERT INTO pageviews (visitor_id, visit_id, path, title, created_at) VALUES (?, ?, ?, ?, ?)', [visitorId, visitId, input.path, input.title, nowIso]);
      return inserted.lastInsertRowid;
    });

    return { tracked: true, visitorId, visitId, pageviewId };
  } catch (error) {
    console.error('[tracking] session refusée', error instanceof Error ? error.message : 'erreur inconnue');
    return { tracked: false };
  }
}

export async function trackPageview(input: TrackPageviewInput): Promise<{ pageviewId: number } | null> {
  return transaction(async (tx) => {
    const visit = await tx.get<{ visitor_id: string; started_at: string }>('SELECT visitor_id, started_at FROM visits WHERE id = ?', [input.visitId]);
    if (!visit || visit.visitor_id !== input.visitorId) return null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const duration = safeDurationSince(visit.started_at, nowMs);

    const inserted = await tx.run('INSERT INTO pageviews (visitor_id, visit_id, path, title, created_at) VALUES (?, ?, ?, ?, ?)', [input.visitorId, input.visitId, input.path, input.title, nowIso]);
    await tx.run('UPDATE visits SET last_seen = ?, exit_page = ?, pageviews_count = pageviews_count + 1, duration_seconds = MAX(duration_seconds, ?) WHERE id = ?', [
      nowIso,
      input.path,
      duration,
      input.visitId,
    ]);
    await tx.run('UPDATE visitors SET last_seen = ?, pageviews_count = pageviews_count + 1 WHERE id = ?', [nowIso, input.visitorId]);
    return { pageviewId: inserted.lastInsertRowid };
  });
}

export async function trackHeartbeat(input: TrackHeartbeatInput): Promise<boolean> {
  return transaction(async (tx) => {
    const visit = await tx.get<{ visitor_id: string; started_at: string }>('SELECT visitor_id, started_at FROM visits WHERE id = ?', [input.visitId]);
    if (!visit || visit.visitor_id !== input.visitorId) return false;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const duration = safeDurationSince(visit.started_at, nowMs);

    await tx.run('UPDATE visits SET last_seen = ?, duration_seconds = MAX(duration_seconds, ?) WHERE id = ?', [nowIso, duration, input.visitId]);
    await tx.run('UPDATE visitors SET last_seen = ? WHERE id = ?', [nowIso, input.visitorId]);
    if (input.pageviewId) {
      const pageview = await tx.get<{ created_at: string }>('SELECT created_at FROM pageviews WHERE id = ? AND visitor_id = ? AND visit_id = ?', [input.pageviewId, input.visitorId, input.visitId]);
      if (pageview) {
        const pageviewDuration = safeDurationSince(pageview.created_at, nowMs);
        await tx.run('UPDATE pageviews SET duration_seconds = MAX(duration_seconds, ?) WHERE id = ?', [pageviewDuration, input.pageviewId]);
      }
    }
    return true;
  });
}

export async function trackEvent(input: TrackEventInput): Promise<boolean> {
  const visitor = await getVisitorDbRow(input.visitorId);
  if (!visitor) return false;
  let visitId: string | null = null;
  if (input.visitId) {
    const visit = await get<{ id: string }>('SELECT id FROM visits WHERE id = ? AND visitor_id = ?', [input.visitId, input.visitorId]);
    visitId = visit ? visit.id : null;
  }
  await run('INSERT INTO events (visitor_id, visit_id, type, label, path, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
    input.visitorId,
    visitId,
    input.type,
    input.label,
    input.path,
    new Date().toISOString(),
  ]);
  return true;
}

export async function resolveVisitorForContact(tx: DbTx, visitorId: string | null | undefined, email: string): Promise<string | null> {
  if (visitorId) {
    const existing = await tx.get<{ id: string }>('SELECT id FROM visitors WHERE id = ?', [visitorId]);
    if (existing) return existing.id;
  }
  const byEmail = await tx.get<{ id: string }>("SELECT id FROM visitors WHERE email <> '' AND lower(email) = lower(?) ORDER BY first_seen ASC LIMIT 1", [email]);
  return byEmail ? byEmail.id : null;
}

export async function identifyVisitor(tx: DbTx, visitorId: string, info: { name: string; email: string; company: string }): Promise<void> {
  const now = new Date().toISOString();
  await tx.run(
    `UPDATE visitors SET
       name = ?, email = ?, company = CASE WHEN ? <> '' THEN ? ELSE company END, identified_at = COALESCE(identified_at, ?), last_seen = ?
     WHERE id = ?`,
    [info.name, info.email, info.company, info.company, now, now, visitorId]
  );
}

export async function deleteVisitor(visitorId: string): Promise<boolean> {
  const result = await run('DELETE FROM visitors WHERE id = ?', [visitorId]);
  return result.changes > 0;
}

export async function purgeOldData(days: number): Promise<{ visits: number; pageviews: number; events: number; visitors: number }> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  return transaction(async (tx) => {
    const events = (await tx.run('DELETE FROM events WHERE created_at < ?', [cutoff])).changes;
    const pageviews = (await tx.run('DELETE FROM pageviews WHERE created_at < ?', [cutoff])).changes;
    const visits = (await tx.run('DELETE FROM visits WHERE last_seen < ?', [cutoff])).changes;
    const visitors = (
      await tx.run(
        `DELETE FROM visitors
         WHERE email = ''
           AND id NOT IN (SELECT DISTINCT visitor_id FROM visits)
           AND id NOT IN (SELECT DISTINCT visitor_id FROM messages WHERE visitor_id IS NOT NULL)`,
        []
      )
    ).changes;
    return { visits, pageviews, events, visitors };
  });
}