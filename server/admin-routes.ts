import { Router } from 'express';
import { adminContentRouter } from './admin-content-routes';
import { getAdminById, db, getMessageDbRow, mapMessage } from './db';
import { hashPassword, verifyPassword } from './crypto';
import {
  accountSchema,
  messageListQuerySchema,
  messageUpdateSchema,
  overviewQuerySchema,
  passwordSchema,
  purgeSchema,
  visitorListQuerySchema,
  visitorNoteSchema,
} from './schemas';
import {
  exportMessagesCsv,
  exportVisitorsCsv,
  getOverview,
  getPulse,
  getVisitorDetail,
  listMessages,
  listVisitors,
} from './queries';
import { deleteVisitor, purgeOldData } from './tracking';

export const adminRouter = Router();

adminRouter.get('/me', (req, res) => {
  const admin = req.admin!;
  res.json({ user: { id: admin.id, name: admin.name, email: admin.email } });
});

adminRouter.patch('/account', (req, res) => {
  const admin = req.admin!;
  const input = accountSchema.parse(req.body ?? {});
  const duplicate = db.prepare('SELECT id FROM admin_users WHERE email = ? COLLATE NOCASE AND id <> ?').get(input.email, admin.id) as { id: number } | undefined;
  if (duplicate) {
    res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée.' });
    return;
  }
  db.prepare('UPDATE admin_users SET name = ?, email = ?, updated_at = ? WHERE id = ?').run(input.name, input.email, new Date().toISOString(), admin.id);
  res.json({ user: { id: admin.id, name: input.name, email: input.email } });
});

adminRouter.post('/password', (req, res) => {
  const admin = req.admin!;
  const input = passwordSchema.parse(req.body ?? {});
  const row = getAdminById(admin.id);
  if (!row || !verifyPassword(input.currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Le mot de passe actuel est incorrect.' });
    return;
  }
  if (verifyPassword(input.newPassword, row.password_hash)) {
    res.status(400).json({ error: 'Choisissez un mot de passe différent de l’actuel.' });
    return;
  }
  db.prepare('UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hashPassword(input.newPassword), new Date().toISOString(), admin.id);
  db.prepare('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?').run(admin.id, admin.sessionHash);
  res.json({ ok: true });
});

adminRouter.post('/sessions/revoke-others', (req, res) => {
  const admin = req.admin!;
  const result = db.prepare('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?').run(admin.id, admin.sessionHash);
  res.json({ ok: true, revoked: Number(result.changes) });
});

adminRouter.get('/pulse', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getPulse());
});

adminRouter.get('/overview', (req, res) => {
  const { days } = overviewQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(getOverview(days));
});

adminRouter.get('/visitors', (req, res) => {
  const query = visitorListQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(listVisitors(query));
});

adminRouter.get('/visitors/export', (_req, res) => {
  const csv = exportVisitorsCsv();
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="visiteurs-${date}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});

adminRouter.get('/visitors/:id', (req, res) => {
  const detail = getVisitorDetail(req.params.id);
  if (!detail) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(detail);
});

adminRouter.patch('/visitors/:id', (req, res) => {
  const input = visitorNoteSchema.parse(req.body ?? {});
  const result = db.prepare('UPDATE visitors SET note = ? WHERE id = ?').run(input.note, req.params.id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.json({ ok: true, note: input.note });
});

adminRouter.delete('/visitors/:id', (req, res) => {
  const deleted = deleteVisitor(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.status(204).end();
});

adminRouter.get('/messages', (req, res) => {
  const query = messageListQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(listMessages(query));
});

adminRouter.get('/messages/export', (_req, res) => {
  const csv = exportMessagesCsv();
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="messages-${date}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});

adminRouter.get('/messages/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const row = getMessageDbRow(id);
  if (!row) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(mapMessage(row));
});

adminRouter.patch('/messages/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const existing = getMessageDbRow(id);
  if (!existing) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  const { status } = messageUpdateSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  if (status === 'new') {
    db.prepare("UPDATE messages SET status = 'new', read_at = NULL, replied_at = NULL WHERE id = ?").run(id);
  } else if (status === 'read') {
    db.prepare("UPDATE messages SET status = 'read', read_at = COALESCE(read_at, ?) WHERE id = ?").run(now, id);
  } else if (status === 'replied') {
    db.prepare("UPDATE messages SET status = 'replied', read_at = COALESCE(read_at, ?), replied_at = COALESCE(replied_at, ?) WHERE id = ?").run(now, now, id);
  } else {
    db.prepare("UPDATE messages SET status = 'archived' WHERE id = ?").run(id);
  }
  const updated = getMessageDbRow(id);
  res.json(updated ? mapMessage(updated) : null);
});

adminRouter.delete('/messages/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const result = db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  res.status(204).end();
});

adminRouter.post('/maintenance/purge', (req, res) => {
  const { days } = purgeSchema.parse(req.body ?? {});
  const deleted = purgeOldData(days);
  res.json({ ok: true, days, deleted });
});

adminRouter.use(adminContentRouter);