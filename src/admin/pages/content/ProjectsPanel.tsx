import { useState, type FormEvent } from 'react';
import { ExternalLink, Eye, EyeOff, Layers, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import type { CoverTheme, Project } from '../../../../shared/types';
import { Dialog } from '../../../components/Dialog';
import { COVER_THEMES, THEME_META, formatDate } from '../../../lib/format';
import { adminApi, errorMessage } from '../../adminApi';
import { ActionButton, ConfirmDialog, EmptyState, PageHeader, useToast } from '../../ui';
import { ReorderButtons, TextAreaField, TextField, ToggleField } from './fields';

interface ProjectsPanelProps {
  projects: Project[];
  onChange: (projects: Project[]) => void;
}

interface ProjectFormState {
  slug: string;
  title: string;
  category: string;
  year: string;
  client: string;
  summary: string;
  challenge: string;
  approach: string;
  details: string[];
  tagsText: string;
  cover: CoverTheme;
  featured: boolean;
  published: boolean;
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

function toFormState(project: Project | null): ProjectFormState {
  return {
    slug: project?.slug ?? '',
    title: project?.title ?? '',
    category: project?.category ?? '',
    year: project?.year ?? '',
    client: project?.client ?? '',
    summary: project?.summary ?? '',
    challenge: project?.challenge ?? '',
    approach: project?.approach ?? '',
    details: project?.details.length ? [...project.details] : [''],
    tagsText: project?.tags.join(', ') ?? '',
    cover: project?.cover ?? 'acid',
    featured: project?.featured ?? true,
    published: project?.published ?? true,
  };
}

export function ProjectsPanel({ projects, onChange }: ProjectsPanelProps) {
  const { notify } = useToast();
  const [modal, setModal] = useState<{ open: boolean; project: Project | null }>({ open: false, project: null });
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/projects/${deleteTarget.id}`, { method: 'DELETE' });
      onChange(projects.filter((item) => item.id !== deleteTarget.id));
      notify('Chantier supprimé.', 'success');
      setDeleteTarget(null);
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (reordering || to < 0 || to >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setReordering(true);
    try {
      await adminApi<{ ok: boolean }>('/projects/reorder', {
        method: 'POST',
        body: { ids: next.map((item) => item.id) },
      });
      onChange(next.map((item, index) => ({ ...item, sortOrder: index + 1 })));
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de réordonner les chantiers.'), 'error');
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Vitrine"
        title="Chantiers"
        description="Les dossiers de mission présentés sur le portfolio. Chaque chantier possède sa page dédiée (/chantiers/slug) ; les éléments non publiés restent visibles uniquement ici."
        actions={
          <ActionButton icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ open: true, project: null })}>
            Nouveau chantier
          </ActionButton>
        }
      />

      {projects.length === 0 ? (
        <div className="adm-card adm-empty-wrap">
          <EmptyState
            icon={<Layers size={24} aria-hidden="true" />}
            title="Aucun chantier"
            text="Créez un premier dossier de mission pour alimenter la section Chantiers."
          />
        </div>
      ) : (
        <div className="adm-edit-list">
          {projects.map((project, index) => {
            const theme = THEME_META[project.cover];
            return (
              <article key={project.id} className={`adm-card adm-edit-item adm-project-item ${!project.published ? 'is-draft' : ''}`}>
                <div className="adm-edit-item__side">
                  <span className="adm-edit-item__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <ReorderButtons
                    index={index}
                    total={projects.length}
                    disabled={reordering}
                    onMove={(from, to) => void move(from, to)}
                    label={`le chantier ${project.title}`}
                  />
                </div>
                <div className="adm-project-item__cover" style={{ background: theme.bg, color: theme.fg }} aria-hidden="true">
                  <span>{project.year || '—'}</span>
                  <strong>{project.title.slice(0, 26)}</strong>
                  <i style={{ background: theme.accent }} />
                </div>
                <div className="adm-edit-item__body">
                  <div className="adm-edit-item__head">
                    <div>
                      <div className="adm-edit-item__title-row">
                        <h2>{project.title}</h2>
                        {project.published ? (
                          <span className="adm-badge adm-badge--msg-replied">
                            <Eye size={12} aria-hidden="true" />
                            Publié
                          </span>
                        ) : (
                          <span className="adm-badge adm-badge--anonymous">
                            <EyeOff size={12} aria-hidden="true" />
                            Brouillon
                          </span>
                        )}
                        {project.featured ? (
                          <span className="adm-badge adm-badge--identified">
                            <Star size={12} aria-hidden="true" />
                            À la une
                          </span>
                        ) : null}
                      </div>
                      <p className="adm-edit-item__sub">
                        <code>{project.slug}</code>
                        <span>{[project.category, project.client].filter(Boolean).join(' · ') || 'Non classé'}</span>
                        <span>Modifié le {formatDate(project.updatedAt)}</span>
                      </p>
                    </div>
                    <div className="adm-edit-item__actions">
                      {project.published ? (
                        <a
                          href={`/chantiers/${project.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="adm-btn adm-btn--ghost adm-btn--sm"
                          title="Ouvrir la page publique du chantier"
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>Voir</span>
                        </a>
                      ) : null}
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        icon={<Pencil size={14} aria-hidden="true" />}
                        onClick={() => setModal({ open: true, project })}
                      >
                        Modifier
                      </ActionButton>
                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--sm adm-icon-btn--danger"
                        onClick={() => setDeleteTarget(project)}
                        aria-label={`Supprimer le chantier ${project.title}`}
                        title="Supprimer"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="adm-edit-item__summary">{project.summary}</p>
                  {project.tags.length > 0 ? (
                    <div className="adm-tag-row">
                      {project.tags.map((tag) => (
                        <span key={tag} className="adm-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modal.open ? (
        <ProjectModal
          project={modal.project}
          onClose={() => setModal({ open: false, project: null })}
          onSaved={(saved) => {
            if (modal.project) {
              onChange(projects.map((item) => (item.id === saved.id ? saved : item)));
              notify('Chantier mis à jour.', 'success');
            } else {
              onChange([...projects, saved]);
              notify('Chantier créé.', 'success');
            }
            setModal({ open: false, project: null });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        eyebrow="Suppression"
        title="Supprimer ce chantier ?"
        confirmLabel="Supprimer le chantier"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <p>
          Le chantier <strong>{deleteTarget?.title}</strong> et sa page publique <code>/chantiers/{deleteTarget?.slug}</code> seront supprimés définitivement.
        </p>
        <p className="adm-confirm__note">Cette action est irréversible.</p>
      </ConfirmDialog>
    </>
  );
}

function ProjectModal({
  project,
  onClose,
  onSaved,
}: {
  project: Project | null;
  onClose: () => void;
  onSaved: (saved: Project) => void;
}) {
  const [form, setForm] = useState<ProjectFormState>(() => toFormState(project));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ProjectFormState>(key: K, value: ProjectFormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (form.title.trim().length < 2) {
      setError('Le titre est obligatoire (2 caractères minimum).');
      return;
    }
    if (form.summary.trim().length < 5) {
      setError('L’accroche est obligatoire (5 caractères minimum).');
      return;
    }
    const slug = form.slug.trim();
    if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Le slug doit contenir uniquement des minuscules, des chiffres et des tirets simples.');
      return;
    }
    const tags = form.tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (tags.length > 12) {
      setError('12 tags au maximum.');
      return;
    }
    if (tags.some((tag) => tag.length > 40)) {
      setError('Chaque tag doit contenir 40 caractères maximum.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        slug,
        title: form.title.trim(),
        category: form.category.trim(),
        year: form.year.trim(),
        client: form.client.trim(),
        summary: form.summary.trim(),
        challenge: form.challenge.trim(),
        approach: form.approach.trim(),
        details: form.details.map((detail) => detail.trim()).filter(Boolean),
        tags,
        cover: form.cover,
        featured: form.featured,
        published: form.published,
      };
      const saved = project
        ? await adminApi<Project>(`/projects/${project.id}`, { method: 'PATCH', body: payload })
        : await adminApi<Project>('/projects', { method: 'POST', body: payload });
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’enregistrer le chantier.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      eyebrow={project ? 'Chantier' : 'Nouveau dossier'}
      title={project ? 'Modifier le chantier' : 'Créer un chantier'}
      size="xl"
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--md" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button type="submit" form="adm-project-form" className="adm-btn adm-btn--primary adm-btn--md" disabled={saving}>
            {saving ? 'Enregistrement…' : project ? 'Enregistrer les modifications' : 'Créer le chantier'}
          </button>
        </>
      }
    >
      <form id="adm-project-form" className="adm-form" onSubmit={handleSubmit} noValidate>
        <div className="adm-form adm-form--grid">
          <TextField
            label="Titre du chantier"
            value={form.title}
            onChange={(value) => {
              setForm((previous) => ({
                ...previous,
                title: value,
                slug: project ? previous.slug : previous.slug && previous.slug !== slugify(previous.title) ? previous.slug : slugify(value),
              }));
            }}
            maxLength={160}
            required
            placeholder="Des fonctionnalités IA en production"
            className="adm-form__span"
          />
          <div className="adm-field adm-form__span">
            <div className="adm-field__label-row">
              <label htmlFor="adm-project-slug">Slug de l’URL</label>
              {!project ? <span className="adm-field__count">Généré depuis le titre si vide</span> : null}
            </div>
            <div className="adm-slug-input">
              <span>/chantiers/</span>
              <input
                id="adm-project-slug"
                className="adm-input is-mono"
                type="text"
                value={form.slug}
                maxLength={100}
                placeholder="mon-chantier"
                onChange={(event) => set('slug', event.target.value.toLowerCase())}
              />
              {!project ? (
                <button type="button" className="adm-link-btn" onClick={() => set('slug', slugify(form.title))}>
                  Générer
                </button>
              ) : null}
            </div>
            <p className="adm-field__hint">Minuscules, chiffres et tirets uniquement. Le slug doit rester unique.</p>
          </div>
          <TextField label="Catégorie" value={form.category} onChange={(value) => set('category', value)} maxLength={80} placeholder="Produit · IA" />
          <TextField label="Année / période" value={form.year} onChange={(value) => set('year', value)} maxLength={40} placeholder="2026" />
          <TextField
            label="Client / contexte"
            value={form.client}
            onChange={(value) => set('client', value)}
            maxLength={120}
            placeholder="Kamgoko"
            className="adm-form__span"
          />
        </div>

        <TextAreaField
          label="Accroche"
          value={form.summary}
          onChange={(value) => set('summary', value)}
          maxLength={600}
          rows={3}
          required
          hint="Résumé court affiché sur la carte du chantier."
        />
        <div className="adm-form adm-form--grid">
          <TextAreaField
            label="Contexte & enjeu"
            value={form.challenge}
            onChange={(value) => set('challenge', value)}
            maxLength={4000}
            rows={5}
            count={false}
            placeholder="Quel était le problème, le besoin ou l’enjeu ?"
          />
          <TextAreaField
            label="Approche & méthode"
            value={form.approach}
            onChange={(value) => set('approach', value)}
            maxLength={4000}
            rows={5}
            count={false}
            placeholder="Comment la mission a-t-elle été menée ?"
          />
        </div>

        <div className="adm-field">
          <div className="adm-field__label-row">
            <span className="adm-field__legend">Livrables & faits marquants</span>
            <span className="adm-field__count">{form.details.length}/15</span>
          </div>
          <p className="adm-field__hint adm-field__hint--top">Chaque ligne apparaît dans la liste « Ce qui a été fait » de la page chantier.</p>
          <div className="adm-list-editor">
            {form.details.map((detail, index) => (
              <div key={index} className="adm-list-editor__row">
                <span className="adm-list-editor__index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <input
                  className="adm-input"
                  type="text"
                  value={detail}
                  maxLength={500}
                  placeholder="Décrivez un livrable ou un résultat concret."
                  aria-label={`Livrable ${index + 1}`}
                  onChange={(event) => set('details', form.details.map((item, i) => (i === index ? event.target.value : item)))}
                />
                <button
                  type="button"
                  className="adm-icon-btn adm-icon-btn--sm adm-list-editor__remove"
                  onClick={() => set('details', form.details.filter((_, i) => i !== index))}
                  aria-label={`Supprimer le livrable ${index + 1}`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          {form.details.length < 15 ? (
            <button type="button" className="adm-add-line" onClick={() => set('details', [...form.details, ''])}>
              <Plus size={15} aria-hidden="true" />
              Ajouter un livrable
            </button>
          ) : null}
        </div>

        <TextField
          label="Tags"
          value={form.tagsText}
          onChange={(value) => set('tagsText', value)}
          maxLength={500}
          placeholder="Fullstack, Intelligence artificielle, API"
          hint="Séparés par des virgules (12 tags maximum, 40 caractères chacun)."
        />

        <div className="adm-cover-picker">
          <span className="adm-field__legend">Thème de couverture</span>
          <div className="adm-cover-picker__options" role="radiogroup" aria-label="Thème de couverture">
            {COVER_THEMES.map((theme) => {
              const meta = THEME_META[theme];
              return (
                <button
                  key={theme}
                  type="button"
                  role="radio"
                  aria-checked={form.cover === theme}
                  className={`adm-cover-option ${form.cover === theme ? 'is-active' : ''}`}
                  style={{ background: meta.bg, color: meta.fg }}
                  onClick={() => set('cover', theme)}
                >
                  <i style={{ background: meta.accent }} aria-hidden="true" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="adm-toggle-row">
          <ToggleField
            label="Publier ce chantier"
            description="Visible sur le site public et accessible via son URL dédiée."
            checked={form.published}
            onChange={(checked) => set('published', checked)}
          />
          <ToggleField
            label="Mettre à la une"
            description="Affiché dans la sélection principale de la section Chantiers."
            checked={form.featured}
            onChange={(checked) => set('featured', checked)}
          />
        </div>

        {error ? (
          <div className="adm-form-alert" role="alert">
            {error}
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}