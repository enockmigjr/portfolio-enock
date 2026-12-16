import { useState, type FormEvent } from 'react';
import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Education } from '../../../../shared/types';
import { Dialog } from '../../../components/Dialog';
import { adminApi, errorMessage } from '../../adminApi';
import { ActionButton, ConfirmDialog, EmptyState, PageHeader, useToast } from '../../ui';
import { ReorderButtons, TextAreaField, TextField } from './fields';

interface EducationsPanelProps {
  educations: Education[];
  onChange: (educations: Education[]) => void;
}

export function EducationsPanel({ educations, onChange }: EducationsPanelProps) {
  const { notify } = useToast();
  const [modal, setModal] = useState<{ open: boolean; education: Education | null }>({ open: false, education: null });
  const [deleteTarget, setDeleteTarget] = useState<Education | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/educations/${deleteTarget.id}`, { method: 'DELETE' });
      onChange(educations.filter((item) => item.id !== deleteTarget.id));
      notify('Formation supprimée.', 'success');
      setDeleteTarget(null);
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (reordering || to < 0 || to >= educations.length) return;
    const next = [...educations];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setReordering(true);
    try {
      await adminApi<{ ok: boolean }>('/educations/reorder', { method: 'POST', body: { ids: next.map((item) => item.id) } });
      onChange(next.map((item, index) => ({ ...item, sortOrder: index + 1 })));
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de réordonner les formations.'), 'error');
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Diplômes"
        title="Formation"
        description="Les diplômes et formations affichés dans la section Parcours. Le premier élément apparaît en tête de la chronologie."
        actions={
          <ActionButton icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ open: true, education: null })}>
            Nouvelle formation
          </ActionButton>
        }
      />

      {educations.length === 0 ? (
        <div className="adm-card adm-empty-wrap">
          <EmptyState
            icon={<GraduationCap size={24} aria-hidden="true" />}
            title="Aucune formation"
            text="Ajoutez un diplôme ou une formation pour compléter la section Parcours."
          />
        </div>
      ) : (
        <div className="adm-edit-list">
          {educations.map((education, index) => (
            <article key={education.id} className="adm-card adm-edit-item">
              <div className="adm-edit-item__side">
                <span className="adm-edit-item__num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <ReorderButtons
                  index={index}
                  total={educations.length}
                  disabled={reordering}
                  onMove={(from, to) => void move(from, to)}
                  label={`la formation ${education.degree}`}
                />
              </div>
              <div className="adm-edit-item__body">
                <div className="adm-edit-item__head">
                  <div>
                    <div className="adm-edit-item__title-row">
                      <h2>{education.degree}</h2>
                    </div>
                    <p className="adm-edit-item__sub">
                      <strong>{education.school}</strong>
                      {education.period ? <span>{education.period}</span> : null}
                      {education.location ? <span>{education.location}</span> : null}
                    </p>
                  </div>
                  <div className="adm-edit-item__actions">
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      icon={<Pencil size={14} aria-hidden="true" />}
                      onClick={() => setModal({ open: true, education })}
                    >
                      Modifier
                    </ActionButton>
                    <button
                      type="button"
                      className="adm-icon-btn adm-icon-btn--sm adm-icon-btn--danger"
                      onClick={() => setDeleteTarget(education)}
                      aria-label={`Supprimer la formation ${education.degree}`}
                      title="Supprimer"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {education.description ? (
                  <p className="adm-edit-item__summary">{education.description}</p>
                ) : (
                  <p className="adm-muted-note">Aucune description complémentaire.</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {modal.open ? (
        <EducationModal
          education={modal.education}
          onClose={() => setModal({ open: false, education: null })}
          onSaved={(saved) => {
            if (modal.education) {
              onChange(educations.map((item) => (item.id === saved.id ? saved : item)));
              notify('Formation mise à jour.', 'success');
            } else {
              onChange([...educations, saved]);
              notify('Formation ajoutée.', 'success');
            }
            setModal({ open: false, education: null });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        eyebrow="Suppression"
        title="Supprimer cette formation ?"
        confirmLabel="Supprimer la formation"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <p>
          La formation <strong>{deleteTarget?.degree}</strong> ({deleteTarget?.school}) disparaîtra immédiatement du portfolio public.
        </p>
      </ConfirmDialog>
    </>
  );
}

function EducationModal({
  education,
  onClose,
  onSaved,
}: {
  education: Education | null;
  onClose: () => void;
  onSaved: (saved: Education) => void;
}) {
  const [degree, setDegree] = useState(education?.degree ?? '');
  const [school, setSchool] = useState(education?.school ?? '');
  const [location, setLocation] = useState(education?.location ?? '');
  const [period, setPeriod] = useState(education?.period ?? '');
  const [description, setDescription] = useState(education?.description ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (degree.trim().length < 2 || school.trim().length < 2) {
      setError('Le diplôme et l’établissement sont obligatoires.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        degree: degree.trim(),
        school: school.trim(),
        location: location.trim(),
        period: period.trim(),
        description: description.trim(),
      };
      const saved = education
        ? await adminApi<Education>(`/educations/${education.id}`, { method: 'PATCH', body: payload })
        : await adminApi<Education>('/educations', { method: 'POST', body: payload });
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’enregistrer la formation.'));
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
      eyebrow={education ? 'Formation' : 'Nouveau diplôme'}
      title={education ? 'Modifier la formation' : 'Ajouter une formation'}
      size="md"
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--md" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button type="submit" form="adm-education-form" className="adm-btn adm-btn--primary adm-btn--md" disabled={saving}>
            {saving ? 'Enregistrement…' : education ? 'Enregistrer' : 'Ajouter la formation'}
          </button>
        </>
      }
    >
      <form id="adm-education-form" className="adm-form" onSubmit={handleSubmit} noValidate>
        <div className="adm-form adm-form--grid">
          <TextField label="Diplôme" value={degree} onChange={setDegree} maxLength={160} required placeholder="Licence en Génie logiciel" className="adm-form__span" />
          <TextField label="Établissement" value={school} onChange={setSchool} maxLength={160} required placeholder="ESGIS Bénin" />
          <TextField label="Lieu" value={location} onChange={setLocation} maxLength={120} placeholder="Cotonou, Bénin" />
        </div>
        <TextField label="Période" value={period} onChange={setPeriod} maxLength={80} placeholder="Septembre 2021 — Juin 2024" />
        <TextAreaField
          label="Description"
          value={description}
          onChange={setDescription}
          maxLength={800}
          rows={4}
          placeholder="Mention, spécialité, projets marquants… (optionnel)"
        />
        {error ? <div className="adm-form-alert" role="alert">{error}</div> : null}
      </form>
    </Dialog>
  );
}