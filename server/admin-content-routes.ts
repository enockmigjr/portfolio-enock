import { Router, type Request, type Response } from 'express';
import { all, get, listEducations, listExperiences, listProjects, listSkills, mapEducation, mapExperience, mapProject, mapSkill, reorder, run, saveSettings, getSettings } from './db';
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

async function nextSortOrder(table: ReorderTable): Promise<number> {
  const row = await get<{ max_order: number }>(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM ${table}`);
  return Number(row?.max_order ?? 0) + 1;
}

async function applyReorder(table: ReorderTable, req: Request, res: Response): Promise<void> {
  const { ids } = reorderSchema.parse(req.body ?? {});
  const existing = await all<{ id: number }>(`SELECT id FROM ${table}`);
  const existingIds = new Set(existing.map((row) => Number(row.id)));
  const uniqueIds = new Set(ids);
  if (ids.length !== existingIds.size || uniqueIds.size !== ids.length || ids.some((id) => !existingIds.has(id))) {
    res.status(400).json({ error: 'La liste à réordonner ne correspond pas aux éléments existants. Rechargez la page.' });
    return;
  }
  await reorder(table, ids);
  res.json({ ok: true });
}

/* ----------------------------- Lecture complète (admin) ----------------------------- */

adminContentRouter.get('/content', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const [settings, experiences, projects, skills, educations] = await Promise.all([
    getSettings(),
    listExperiences(),
    listProjects(true),
    listSkills(),
    listEducations(),
  ]);
  res.json({ settings, experiences, projects, skills, educations });
});

/* ----------------------------- Profil / réglages du site ----------------------------- */

adminContentRouter.patch('/settings', async (req, res) => {
  const parsed = settingsSchema.parse(req.body ?? {});
  const saved = await saveSettings(parsed);
  res.json(saved);
});

/* ----------------------------- Expériences ----------------------------- */

adminContentRouter.post('/experiences', async (req, res) => {
  const input = experienceInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const bullets = cleanList(input.bullets);
  const tags = cleanList(input.tags);
  const sortOrder = await nextSortOrder('experiences');
  const result = await run(
    'INSERT INTO experiences (role, company, period, location, summary, bullets, tags, current, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [input.role, input.company, input.period, input.location, input.summary, JSON.stringify(bullets), JSON.stringify(tags), input.current ? 1 : 0, sortOrder, now, now]
  );
  if (input.current) await run('UPDATE experiences SET current = 0 WHERE id <> ?', [result.lastInsertRowid]);
  const row = await get<Parameters<typeof mapExperience>[0]>('SELECT * FROM experiences WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(mapExperience(row!));
});

adminContentRouter.patch('/experiences/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = await get<{ id: number }>('SELECT id FROM experiences WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Expérience introuvable.' });
    return;
  }
  const input = experienceInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  await run(
    'UPDATE experiences SET role = ?, company = ?, period = ?, location = ?, summary = ?, bullets = ?, tags = ?, current = ?, updated_at = ? WHERE id = ?',
    [input.role, input.company, input.period, input.location, input.summary, JSON.stringify(cleanList(input.bullets)), JSON.stringify(cleanList(input.tags)), input.current ? 1 : 0, now, id]
  );
  if (input.current) await run('UPDATE experiences SET current = 0 WHERE id <> ?', [id]);
  const row = await get<Parameters<typeof mapExperience>[0]>('SELECT * FROM experiences WHERE id = ?', [id]);
  res.json(mapExperience(row!));
});

adminContentRouter.delete('/experiences/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = await run('DELETE FROM experiences WHERE id = ?', [id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Expérience introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/experiences/reorder', async (req, res) => {
  await applyReorder('experiences', req, res);
});

/* ----------------------------- Projets / chantiers ----------------------------- */

adminContentRouter.post('/projects', async (req, res) => {
  const input = projectInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const slug = input.slug?.trim() || slugify(input.title) || 'chantier';
  const duplicate = await get<{ id: number }>('SELECT id FROM projects WHERE slug = ?', [slug]);
  if (duplicate) {
    res.status(409).json({ error: 'Ce slug est déjà utilisé par un autre chantier.' });
    return;
  }
  const sortOrder = await nextSortOrder('projects');
  const result = await run(
    `INSERT INTO projects (slug, title, category, year, client, summary, challenge, approach, details, tags, cover, featured, published, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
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
      now,
    ]
  );
  const row = await get<Parameters<typeof mapProject>[0]>('SELECT * FROM projects WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(mapProject(row!));
});

adminContentRouter.patch('/projects/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = await get<{ id: number; slug: string }>('SELECT id, slug FROM projects WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Chantier introuvable.' });
    return;
  }
  const input = projectInputSchema.parse(req.body ?? {});
  const slug = input.slug?.trim() || existing.slug;
  const duplicate = await get<{ id: number }>('SELECT id FROM projects WHERE slug = ? AND id <> ?', [slug, id]);
  if (duplicate) {
    res.status(409).json({ error: 'Ce slug est déjà utilisé par un autre chantier.' });
    return;
  }
  const now = new Date().toISOString();
  await run(
    `UPDATE projects SET slug = ?, title = ?, category = ?, year = ?, client = ?, summary = ?, challenge = ?, approach = ?,
       details = ?, tags = ?, cover = ?, featured = ?, published = ?, updated_at = ? WHERE id = ?`,
    [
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
      id,
    ]
  );
  const row = await get<Parameters<typeof mapProject>[0]>('SELECT * FROM projects WHERE id = ?', [id]);
  res.json(mapProject(row!));
});

adminContentRouter.delete('/projects/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = await run('DELETE FROM projects WHERE id = ?', [id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Chantier introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/projects/reorder', async (req, res) => {
  await applyReorder('projects', req, res);
});
/* ----------------------------- Compétences ----------------------------- */

adminContentRouter.post('/skills', async (req, res) => {
  const input = skillInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const result = await run('INSERT INTO skills (name, category, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
    input.name,
    input.category,
    input.description,
    await nextSortOrder('skills'),
    now,
    now,
  ]);
  const row = await get<Parameters<typeof mapSkill>[0]>('SELECT * FROM skills WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(mapSkill(row!));
});

adminContentRouter.patch('/skills/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = await get<{ id: number }>('SELECT id FROM skills WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Compétence introuvable.' });
    return;
  }
  const input = skillInputSchema.parse(req.body ?? {});
  await run('UPDATE skills SET name = ?, category = ?, description = ?, updated_at = ? WHERE id = ?', [input.name, input.category, input.description, new Date().toISOString(), id]);
  const row = await get<Parameters<typeof mapSkill>[0]>('SELECT * FROM skills WHERE id = ?', [id]);
  res.json(mapSkill(row!));
});

adminContentRouter.delete('/skills/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = await run('DELETE FROM skills WHERE id = ?', [id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Compétence introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/skills/reorder', async (req, res) => {
  await applyReorder('skills', req, res);
});

/* ----------------------------- Formation ----------------------------- */

adminContentRouter.post('/educations', async (req, res) => {
  const input = educationInputSchema.parse(req.body ?? {});
  const now = new Date().toISOString();
  const result = await run('INSERT INTO educations (degree, school, location, period, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
    input.degree,
    input.school,
    input.location,
    input.period,
    input.description,
    await nextSortOrder('educations'),
    now,
    now,
  ]);
  const row = await get<Parameters<typeof mapEducation>[0]>('SELECT * FROM educations WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(mapEducation(row!));
});

adminContentRouter.patch('/educations/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const existing = await get<{ id: number }>('SELECT id FROM educations WHERE id = ?', [id]);
  if (!existing) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  const input = educationInputSchema.parse(req.body ?? {});
  await run('UPDATE educations SET degree = ?, school = ?, location = ?, period = ?, description = ?, updated_at = ? WHERE id = ?', [
    input.degree,
    input.school,
    input.location,
    input.period,
    input.description,
    new Date().toISOString(),
    id,
  ]);
  const row = await get<Parameters<typeof mapEducation>[0]>('SELECT * FROM educations WHERE id = ?', [id]);
  res.json(mapEducation(row!));
});

adminContentRouter.delete('/educations/:id', async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;
  const result = await run('DELETE FROM educations WHERE id = ?', [id]);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Formation introuvable.' });
    return;
  }
  res.status(204).end();
});

adminContentRouter.post('/educations/reorder', async (req, res) => {
  await applyReorder('educations', req, res);
});