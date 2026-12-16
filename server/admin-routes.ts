import { Router } from 'express';
import { adminContentRouter } from './admin-content-routes';
import { get, getAdminById, getMessageDbRow, mapMessage, run } from './db';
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

adminRouter.patch('/account', async (req, res) => {
  const admin = req.admin!;
  const input = accountSchema.parse(req.body ?? {});
  const duplicate = await get<{ id: number }>('SELECT id FROM admin_users WHERE email = ? COLLATE NOCASE AND id <> ?', [input.email, admin.id]);
  if (duplicate) {
    res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée.' });
    return;
  }
  await run('UPDATE admin_users SET name = ?, email = ?, updated_at = ? WHERE id = ?', [input.name, input.email, new Date().toISOString(), admin.id]);
  res.json({ user: { id: admin.id, name: input.name, email: input.email } });
});

adminRouter.post('/password', async (req, res) => {
  const admin = req.admin!;
  const input = passwordSchema.parse(req.body ?? {});
  const row = await getAdminById(admin.id);
  if (!row || !verifyPassword(input.currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Le mot de passe actuel est incorrect.' });
    return;
  }
  if (verifyPassword(input.newPassword, row.password_hash)) {
    res.status(400).json({ error: 'Choisissez un mot de passe différent de l’actuel.' });
    return;
  }
  await run('UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?', [hashPassword(input.newPassword), new Date().toISOString(), admin.id]);
  await run('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?', [admin.id, admin.sessionHash]);
  res.json({ ok: true });
});

adminRouter.post('/sessions/revoke-others', async (req, res) => {
  const admin = req.admin!;
  const result = await run('DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?', [admin.id, admin.sessionHash]);
  res.json({ ok: true, revoked: result.changes });
});

adminRouter.get('/pulse', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await getPulse());
});

adminRouter.get('/overview', async (req, res) => {
  const { days } = overviewQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(await getOverview(days));
});

adminRouter.get('/visitors', async (req, res) => {
  const query = visitorListQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(await listVisitors(query));
});

adminRouter.get('/visitors/export', async (_req, res) => {
  const csv = await exportVisitorsCsv();
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="visiteurs-${date}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});

adminRouter.get('/visitors/:id', async (req, res) => {
  const detail = await getVisitorDetail(req.params.id);
  if (!detail) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(detail);
});

adminRouter.patch('/visitors/:id', async (req, res) => {
  const input = visitorNoteSchema.parse(req.body ?? {});
  const result = await run('UPDATE visitors SET note = ? WHERE id = ?', [input.note, req.params.id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.json({ ok: true, note: input.note });
});

adminRouter.delete('/visitors/:id', async (req, res) => {
  const deleted = await deleteVisitor(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Visiteur introuvable.' });
    return;
  }
  res.status(204).end();
});

adminRouter.get('/messages', async (req, res) => {
  const query = messageListQuerySchema.parse(req.query);
  res.setHeader('Cache-Control', 'no-store');
  res.json(await listMessages(query));
});

adminRouter.get('/messages/export', async (_req, res) => {
  const csv = await exportMessagesCsv();
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="messages-${date}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
});

adminRouter.get('/messages/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const row = await getMessageDbRow(id);
  if (!row) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(mapMessage(row));
});

adminRouter.patch('/messages/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const existing = await getMessageDbRow(id);
  if (!existing) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  const { status } = messageUpdateSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  if (status === 'new') {
    await run("UPDATE messages SET status = 'new', read_at = NULL, replied_at = NULL WHERE id = ?", [id]);
  } else if (status === 'read') {
    await run("UPDATE messages SET status = 'read', read_at = COALESCE(read_at, ?) WHERE id = ?", [now, id]);
  } else if (status === 'replied') {
    await run("UPDATE messages SET status = 'replied', read_at = COALESCE(read_at, ?), replied_at = COALESCE(replied_at, ?) WHERE id = ?", [now, now, id]);
  } else {
    await run("UPDATE messages SET status = 'archived' WHERE id = ?", [id]);
  }
  const updated = await getMessageDbRow(id);
  res.json(updated ? mapMessage(updated) : null);
});

adminRouter.delete('/messages/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const result = await run('DELETE FROM messages WHERE id = ?', [id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Message introuvable.' });
    return;
  }
  res.status(204).end();
});

adminRouter.post('/maintenance/purge', async (req, res) => {
  const { days } = purgeSchema.parse(req.body ?? {});
  const deleted = await purgeOldData(days);
  res.json({ ok: true, days, deleted });
});

adminRouter.use(adminContentRouter);