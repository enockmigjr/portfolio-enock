import { Router } from 'express';
import { createRateLimiter } from './auth';
import { getPublicContent, transaction } from './db';
import { contactSchema, trackEventSchema, trackHeartbeatSchema, trackPageviewSchema, trackSessionSchema } from './schemas';
import { identifyVisitor, resolveVisitorForContact, trackEvent, trackHeartbeat, trackPageview, trackSession } from './tracking';

export const publicRouter = Router();

const trackLimiter = createRateLimiter({
  prefix: 'track',
  windowMs: 60 * 1000,
  max: 240,
  message: 'Trop de requêtes de mesure. Réessayez dans un instant.',
});

const contactLimiter = createRateLimiter({
  prefix: 'contact',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Trop de messages envoyés. Réessayez dans quelques minutes ou écrivez directement par e-mail.',
});

publicRouter.get('/content', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await getPublicContent());
});

publicRouter.post('/track/session', trackLimiter, async (req, res) => {
  const input = trackSessionSchema.parse(req.body ?? {});
  const result = await trackSession(input, req);
  res.json(result);
});

publicRouter.post('/track/pageview', trackLimiter, async (req, res) => {
  const input = trackPageviewSchema.parse(req.body ?? {});
  const result = await trackPageview(input);
  if (!result) {
    res.status(404).json({ error: 'Session de mesure inconnue.' });
    return;
  }
  res.json(result);
});

publicRouter.post('/track/heartbeat', trackLimiter, async (req, res) => {
  const input = trackHeartbeatSchema.parse(req.body ?? {});
  const ok = await trackHeartbeat(input);
  if (!ok) {
    res.status(404).json({ error: 'Session de mesure inconnue.' });
    return;
  }
  res.status(204).end();
});

publicRouter.post('/track/event', trackLimiter, async (req, res) => {
  const input = trackEventSchema.parse(req.body ?? {});
  const ok = await trackEvent(input);
  if (!ok) {
    res.status(404).json({ error: 'Visiteur inconnu.' });
    return;
  }
  res.status(204).end();
});

publicRouter.post('/contact', contactLimiter, async (req, res) => {
  const input = contactSchema.parse(req.body ?? {});

  // Champ piège invisible : les robots le remplissent, les humains non.
  if (input.website.trim() !== '') {
    res.status(200).json({ ok: true });
    return;
  }

  const now = new Date().toISOString();
  const subject = input.subject || 'Nouveau message depuis le portfolio';

  const messageId = await transaction(async (tx) => {
    const visitorId = await resolveVisitorForContact(tx, input.visitorId, input.email);
    if (visitorId) {
      await identifyVisitor(tx, visitorId, { name: input.name, email: input.email, company: input.company });
    }
    const result = await tx.run(
      "INSERT INTO messages (visitor_id, name, email, company, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?)",
      [visitorId, input.name, input.email, input.company, subject, input.message, now]
    );
    return result.lastInsertRowid;
  });

  res.status(201).json({ ok: true, id: messageId });
});