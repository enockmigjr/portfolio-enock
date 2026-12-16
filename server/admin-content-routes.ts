import { Router, type Request, type Response } from 'express';
import { db, getSettings, listEducations, listExperiences, listProjects, listSkills, mapEducation, mapExperience, mapProject, mapSkill, reorder, saveSettings } from './db';
import {
  educationInputSchema,
  experienceInputSchema,
  projectInputSchema,
  reorderSchema,
  settingsSchema,
  skillInputSchema,
} from './schemas';
import type { ReorderTable } from './db';

export const adminContentRouter = Router();

function cleanList(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const value = raw.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parseId(req: Request, res: Response): number | null {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return null;
  }
  return id;
}

function nextSortOrder(table: ReorderTable): number {
  const row = db.prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM ${table}`).get() as { max_order: number };
  return Number(row.max_order) + 1;
}

function applyReorder(table: ReorderTable, req: Request, res: Response): void {
  const { ids } = reorderSchema.parse(req.body ?? {});
  const existing = db.prepare(`SELECT id FROM ${table}`).all() as Array<{ id: number }>;
  const existingIds = new Set(existing.map((row) => Number(row.id)));
  const uniqueIds = new Set(ids);
  if (ids.length !== existingIds.size || uniqueIds.size !== ids.length || ids.some((id) => !existingIds.has(id))) {
    res.status(400).json({ error: 'La liste à réordonner ne correspond pas aux éléments existants. Rechargez la page.' });
    return;
  }
  reorder(table, ids);
  res.json({ ok: true });
}

/* ----------------------------- Lecture complète (admin) ----------------------------- */

adminContentRouter.get('/content', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    settings: getSettings(),
    experiences: listExperiences(),
    projects: listProjects(true),
    skills: listSkills(),
    educations: listEducations(),
  });
});

/* ----------------------------- Profil / réglages du site ----------------------------- */

adminContentRouter.patch('/settings', (req, res) => {
  const parsed = settingsSchema.parse(req.body ?? {});
  const saved = saveSettings(parsed);
  res.json(saved);
});

/* ----------------------------- Expériences ----------------------------- */

adminContentRouter.post('/experiences', (req, res) => {
  const input = experienceInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const bullets = cleanList(input.bullets);
  const tags = cleanList(input.tags);
  const sortOrder = nextSortOrder('experiences');
  const result = db
    .prepare(
      'INSERT INTO experiences (role, company, period, location, summary, bullets, tags, current, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(input.role, input.company, input.period, input.location, input.summary, JSON.stringify(bullets), JSON.stringify(tags), input.current ? 1 : 0, sortOrder, now, now);
  if (input.current) db.prepare('UPDATE experiences SET current = 0 WHERE id <> ?').run(Number(result.lastInsertRowid));
  const row = db.prepare('SELECT * FROM experiences WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as Parameters<typeof mapExperience>[0];
  res.status(201).json(mapExperience(row));
});

adminContentRouter.patch('/experiences/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = db.prepare('SELECT id FROM experiences WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Expérience introuvable.' });
    return;
  }
  const input = experienceInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE experiences SET role = ?, company = ?, period = ?, location = ?, summary = ?, bullets = ?, tags = ?, current = ?, updated_at = ? WHERE id = ?'
  ).run(
    input.role,
    input.company,
    input.period,
    input.location,
    input.summary,
    JSON.stringify(cleanList(input.bullets)),
    JSON.stringify(cleanList(input.tags)),
    input.current ? 1 : 0,
    now,
    id
  );
  if (input.current) db.prepare('UPDATE experiences SET current = 0 WHERE id <> ?').run(id);
  const row = db.prepare('SELECT * FROM experiences WHERE id = ?').get(id) as unknown as Parameters<typeof mapExperience>[0];
  res.json(mapExperience(row));
});

adminContentRouter.delete('/experiences/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = db.prepare('DELETE FROM experiences WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Expérience introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/experiences/reorder', (req, res) => applyReorder('experiences', req, res));

/* ----------------------------- Projets / chantiers ----------------------------- */

adminContentRouter.post('/projects', (req, res) => {
  const input = projectInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const slug = input.slug?.trim() || slugify(input.title) || 'chantier';
  const duplicate = db.prepare('SELECT id FROM projects WHERE slug = ?').get(slug);
  if (duplicate) {
    res.status(409).json({ error: 'Ce slug est déjà utilisé par un autre chantier.' });
    return;
  }
  const sortOrder = nextSortOrder('projects');
  const result = db
    .prepare(
      `INSERT INTO projects (slug, title, category, year, client, summary, challenge, approach, details, tags, cover, featured, published, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      input.title,
      input.category,
      input.year,
      input.client,
      input.summary,
      input.challenge,
      input.approach,
      JSON.stringify(cleanList(input.details)),
      JSON.stringify(cleanList(input.tags)),
      input.cover,
      input.featured ? 1 : 0,
      input.published ? 1 : 0,
      sortOrder,
      now,
      now
    );
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as Parameters<typeof mapProject>[0];
  res.status(201).json(mapProject(row));
});

adminContentRouter.patch('/projects/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = db.prepare('SELECT id, slug FROM projects WHERE id = ?').get(id) as { id: number; slug: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Chantier introuvable.' });
    return;
  }
  const input = projectInputSchema.parse(req.body ?? {});
  const slug = input.slug?.trim() || existing.slug;
  const duplicate = db.prepare('SELECT id FROM projects WHERE slug = ? AND id <> ?').get(slug, id);
  if (duplicate) {
    res.status(409).json({ error: 'Ce slug est déjà utilisé par un autre chantier.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE projects SET slug = ?, title = ?, category = ?, year = ?, client = ?, summary = ?, challenge = ?, approach = ?,
       details = ?, tags = ?, cover = ?, featured = ?, published = ?, updated_at = ? WHERE id = ?`
  ).run(
    slug,
    input.title,
    input.category,
    input.year,
    input.client,
    input.summary,
    input.challenge,
    input.approach,
    JSON.stringify(cleanList(input.details)),
    JSON.stringify(cleanList(input.tags)),
    input.cover,
    input.featured ? 1 : 0,
    input.published ? 1 : 0,
    now,
    id
  );
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as unknown as Parameters<typeof mapProject>[0];
  res.json(mapProject(row));
});

adminContentRouter.delete('/projects/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Chantier introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/projects/reorder', (req, res) => applyReorder('projects', req, res));

/* ----------------------------- Compétences ----------------------------- */

adminContentRouter.post('/skills', (req, res) => {
  const input = skillInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO skills (name, category, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(input.name, input.category, input.description, nextSortOrder('skills'), now, now);
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as Parameters<typeof mapSkill>[0];
  res.status(201).json(mapSkill(row));
});

adminContentRouter.patch('/skills/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  if (!db.prepare('SELECT id FROM skills WHERE id = ?').get(id)) {
    res.status(404).json({ error: 'Compétence introuvable.' });
    return;
  }
  const input = skillInputSchema.parse(req.body ?? {});
  db.prepare('UPDATE skills SET name = ?, category = ?, description = ?, updated_at = ? WHERE id = ?').run(
    input.name,
    input.category,
    input.description,
    new Date().toISOString(),
    id
  );
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(id) as unknown as Parameters<typeof mapSkill>[0];
  res.json(mapSkill(row));
});

adminContentRouter.delete('/skills/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = db.prepare('DELETE FROM skills WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Compétence introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/skills/reorder', (req, res) => applyReorder('skills', req, res));

/* ----------------------------- Formation ----------------------------- */

adminContentRouter.post('/educations', (req, res) => {
  const input = educationInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO educations (degree, school, location, period, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(input.degree, input.school, input.location, input.period, input.description, nextSortOrder('educations'), now, now);
  const row = db.prepare('SELECT * FROM educations WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as Parameters<typeof mapEducation>[0];
  res.status(201).json(mapEducation(row));
});

adminContentRouter.patch('/educations/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  if (!db.prepare('SELECT id FROM educations WHERE id = ?').get(id)) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  const input = educationInputSchema.parse(req.body ?? {});
  db.prepare('UPDATE educations SET degree = ?, school = ?, location = ?, period = ?, description = ?, updated_at = ? WHERE id = ?').run(
    input.degree,
    input.school,
    input.location,
    input.period,
    input.description,
    new Date().toISOString(),
    id
  );
  const row = db.prepare('SELECT * FROM educations WHERE id = ?').get(id) as unknown as Parameters<typeof mapEducation>[0];
  res.json(mapEducation(row));
});

adminContentRouter.delete('/educations/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = db.prepare('DELETE FROM educations WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/educations/reorder', (req, res) => applyReorder('educations', req, res));