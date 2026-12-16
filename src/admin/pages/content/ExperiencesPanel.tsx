import { useState, type FormEvent } from 'react';
import { Briefcase, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Experience } from '../../../../shared/types';
import { Dialog } from '../../../components/Dialog';
import { adminApi, errorMessage } from '../../adminApi';
import { ActionButton, ConfirmDialog, EmptyState, PageHeader, useToast } from '../../ui';
import { ListField, ReorderButtons, TextAreaField, TextField, ToggleField } from './fields';

interface ExperiencesPanelProps {
  experiences: Experience[];
  onChange: (experiences: Experience[]) => void;
}

interface ExperienceFormState {
  role: string;
  company: string;
  period: string;
  location: string;
  summary: string;
  bullets: string[];
  tagsText: string;
  current: boolean;
}

function toFormState(experience: Experience | null): ExperienceFormState {
  return {
    role: experience?.role ?? '',
    company: experience?.company ?? '',
    period: experience?.period ?? '',
    location: experience?.location ?? '',
    summary: experience?.summary ?? '',
    bullets: experience?.bullets.length ? [...experience.bullets] : [''],
    tagsText: experience?.tags.join(', ') ?? '',
    current: experience?.current ?? false,
  };
}

export function ExperiencesPanel({ experiences, onChange }: ExperiencesPanelProps) {
  const { notify } = useToast();
  const [modal, setModal] = useState<{ open: boolean; experience: Experience | null }>({ open: false, experience: null });
  const [deleteTarget, setDeleteTarget] = useState<Experience | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/experiences/${deleteTarget.id}`, { method: 'DELETE' });
      onChange(experiences.filter((item) => item.id !== deleteTarget.id));
      notify('Expérience supprimée.', 'success');
      setDeleteTarget(null);
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (reordering || to < 0 || to >= experiences.length) return;
    const next = [...experiences];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setReordering(true);
    try {
      await adminApi<{ ok: boolean }>('/experiences/reorder', {
        method: 'POST',
        body: { ids: next.map((item) => item.id) },
      });
      onChange(next.map((item, index) => ({ ...item, sortOrder: index + 1 })));
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de réordonner les expériences.'), 'error');
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Parcours"
        title="Expériences"
        description="Les étapes professionnelles affichées dans la section Parcours et sur la page d’accueil. L’expérience marquée « en cours » porte le badge actif."
        actions={
          <ActionButton icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ open: true, experience: null })}>
            Nouvelle expérience
          </ActionButton>
        }
      />

      {experiences.length === 0 ? (
        <div className="adm-card adm-empty-wrap">
          <EmptyState
            icon={<Briefcase size={24} aria-hidden="true" />}
            title="Aucune expérience"
            text="Ajoutez une première expérience pour alimenter la section Parcours du portfolio."
          />
        </div>
      ) : (
        <div className="adm-edit-list">
          {experiences.map((experience, index) => (
            <article key={experience.id} className="adm-card adm-edit-item">
              <div className="adm-edit-item__side">
                <span className="adm-edit-item__num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <ReorderButtons
                  index={index}
                  total={experiences.length}
                  disabled={reordering}
                  onMove={(from, to) => void move(from, to)}
                  label={`l’expérience ${experience.role} chez ${experience.company}`}
                />
              </div>
              <div className="adm-edit-item__body">
                <div className="adm-edit-item__head">
                  <div>
                    <div className="adm-edit-item__title-row">
                      <h2>{experience.role}</h2>
                      {experience.current ? <span className="adm-badge adm-badge--live">En cours</span> : null}
                    </div>
                    <p className="adm-edit-item__sub">
                      <strong>{experience.company}</strong>
                      <span>{experience.period}</span>
                      {experience.location ? <span>{experience.location}</span> : null}
                    </p>
                  </div>
                  <div className="adm-edit-item__actions">
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      icon={<Pencil size={14} aria-hidden="true" />}
                      onClick={() => setModal({ open: true, experience })}
                    >
                      Modifier
                    </ActionButton>
                    <button
                      type="button"
                      className="adm-icon-btn adm-icon-btn--sm adm-icon-btn--danger"
                      onClick={() => setDeleteTarget(experience)}
                      aria-label={`Supprimer l’expérience ${experience.role}`}
                      title="Supprimer"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {experience.summary ? <p className="adm-edit-item__summary">{experience.summary}</p> : null}
                {experience.bullets.length > 0 ? (
                  <ul className="adm-edit-item__bullets">
                    {experience.bullets.map((bullet, bulletIndex) => (
                      <li key={bulletIndex}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
                {experience.tags.length > 0 ? (
                  <div className="adm-tag-row">
                    {experience.tags.map((tag) => (
                      <span key={tag} className="adm-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {modal.open ? (
        <ExperienceModal
          experience={modal.experience}
          onClose={() => setModal({ open: false, experience: null })}
          onSaved={(saved) => {
            if (modal.experience) {
              onChange(experiences.map((item) => (item.id === saved.id ? saved : item)));
              notify('Expérience mise à jour.', 'success');
            } else {
              onChange([...experiences, saved]);
              notify('Expérience ajoutée.', 'success');
            }
            setModal({ open: false, experience: null });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        eyebrow="Suppression"
        title="Supprimer cette expérience ?"
        confirmLabel="Supprimer l’expérience"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <p>
          L’expérience <strong>{deleteTarget?.role}</strong> chez <strong>{deleteTarget?.company}</strong> disparaîtra immédiatement du portfolio public.
        </p>
        <p className="adm-confirm__note">Cette action est définitive.</p>
      </ConfirmDialog>
    </>
  );
}

function ExperienceModal({
  experience,
  onClose,
  onSaved,
}: {
  experience: Experience | null;
  onClose: () => void;
  onSaved: (saved: Experience) => void;
}) {
  const [form, setForm] = useState<ExperienceFormState>(() => toFormState(experience));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ExperienceFormState>(key: K, value: ExperienceFormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (form.role.trim().length < 2 || form.company.trim().length < 2 || form.period.trim().length < 2) {
      setError('Le poste, l’entreprise et la période sont obligatoires.');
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
        role: form.role.trim(),
        company: form.company.trim(),
        period: form.period.trim(),
        location: form.location.trim(),
        summary: form.summary.trim(),
        bullets: form.bullets.map((bullet) => bullet.trim()).filter(Boolean),
        tags,
        current: form.current,
      };
      const saved = experience
        ? await adminApi<Experience>(`/experiences/${experience.id}`, { method: 'PATCH', body: payload })
        : await adminApi<Experience>('/experiences', { method: 'POST', body: payload });
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’enregistrer l’expérience.'));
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
      eyebrow={experience ? 'Parcours' : 'Nouvelle étape'}
      title={experience ? 'Modifier l’expérience' : 'Ajouter une expérience'}
      size="lg"
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--md" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button type="submit" form="adm-experience-form" className="adm-btn adm-btn--primary adm-btn--md" disabled={saving}>
            {saving ? 'Enregistrement…' : experience ? 'Enregistrer les modifications' : 'Ajouter l’expérience'}
          </button>
        </>
      }
    >
      <form id="adm-experience-form" className="adm-form" onSubmit={handleSubmit} noValidate>
        <div className="adm-form adm-form--grid">
          <TextField label="Poste" value={form.role} onChange={(value) => set('role', value)} maxLength={120} required placeholder="Développeur Fullstack" />
          <TextField label="Entreprise / structure" value={form.company} onChange={(value) => set('company', value)} maxLength={120} required placeholder="Kamgoko" />
          <TextField label="Période" value={form.period} onChange={(value) => set('period', value)} maxLength={80} required placeholder="Mai 2026 — Présent" />
          <TextField label="Lieu" value={form.location} onChange={(value) => set('location', value)} maxLength={120} placeholder="Cotonou, Bénin (optionnel)" />
        </div>
        <TextAreaField
          label="Résumé du poste"
          value={form.summary}
          onChange={(value) => set('summary', value)}
          maxLength={500}
          rows={3}
          placeholder="Une phrase pour situer la mission."
        />
        <ListField
          label="Missions & réalisations"
          values={form.bullets}
          onChange={(values) => set('bullets', values)}
          addLabel="Ajouter une mission"
          placeholder="Décrivez une mission ou une réalisation concrète."
          maxItems={15}
          maxLength={400}
          hint="Chaque ligne devient un point clé de l’expérience. Les lignes vides sont ignorées."
        />
        <TextField
          label="Tags / technologies"
          value={form.tagsText}
          onChange={(value) => set('tagsText', value)}
          maxLength={500}
          placeholder="Fullstack, IA, API, Production"
          hint="Séparés par des virgules (12 tags maximum, 40 caractères chacun)."
        />
        <ToggleField
          label="Expérience en cours"
          description="Affiche le badge « En cours » et retire ce badge des autres expériences."
          checked={form.current}
          onChange={(checked) => set('current', checked)}
        />
        {error ? <div className="adm-form-alert" role="alert">{error}</div> : null}
      </form>
    </Dialog>
  );
}