import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { Skill } from '../../../../shared/types';
import { Dialog } from '../../../components/Dialog';
import { adminApi, errorMessage } from '../../adminApi';
import { ActionButton, ConfirmDialog, EmptyState, PageHeader, useToast } from '../../ui';
import { ReorderButtons, TextAreaField, TextField } from './fields';

interface SkillsPanelProps {
  skills: Skill[];
  onChange: (skills: Skill[]) => void;
}

export function SkillsPanel({ skills, onChange }: SkillsPanelProps) {
  const { notify } = useToast();
  const [modal, setModal] = useState<{ open: boolean; skill: Skill | null }>({ open: false, skill: null });
  const [deleteTarget, setDeleteTarget] = useState<Skill | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/skills/${deleteTarget.id}`, { method: 'DELETE' });
      onChange(skills.filter((item) => item.id !== deleteTarget.id));
      notify('Compétence supprimée.', 'success');
      setDeleteTarget(null);
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const move = async (from: number, to: number) => {
    if (reordering || to < 0 || to >= skills.length) return;
    const next = [...skills];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setReordering(true);
    try {
      await adminApi<{ ok: boolean }>('/skills/reorder', { method: 'POST', body: { ids: next.map((item) => item.id) } });
      onChange(next.map((item, index) => ({ ...item, sortOrder: index + 1 })));
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de réordonner les compétences.'), 'error');
    } finally {
      setReordering(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Savoir-faire"
        title="Compétences"
        description="Les expertises mises en avant dans la section Savoir-faire. Leur ordre définit la progression affichée sur le portfolio."
        actions={
          <ActionButton icon={<Plus size={16} aria-hidden="true" />} onClick={() => setModal({ open: true, skill: null })}>
            Nouvelle compétence
          </ActionButton>
        }
      />

      {skills.length === 0 ? (
        <div className="adm-card adm-empty-wrap">
          <EmptyState
            icon={<Sparkles size={24} aria-hidden="true" />}
            title="Aucune compétence"
            text="Ajoutez vos expertises principales pour construire la section Savoir-faire."
          />
        </div>
      ) : (
        <div className="adm-edit-list">
          {skills.map((skill, index) => (
            <article key={skill.id} className="adm-card adm-edit-item adm-skill-item">
              <div className="adm-edit-item__side">
                <span className="adm-edit-item__num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <ReorderButtons
                  index={index}
                  total={skills.length}
                  disabled={reordering}
                  onMove={(from, to) => void move(from, to)}
                  label={`la compétence ${skill.name}`}
                />
              </div>
              <div className="adm-edit-item__body">
                <div className="adm-edit-item__head">
                  <div>
                    <div className="adm-edit-item__title-row">
                      <h2>{skill.name}</h2>
                      {skill.category ? <span className="adm-tag">{skill.category}</span> : null}
                    </div>
                  </div>
                  <div className="adm-edit-item__actions">
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      icon={<Pencil size={14} aria-hidden="true" />}
                      onClick={() => setModal({ open: true, skill })}
                    >
                      Modifier
                    </ActionButton>
                    <button
                      type="button"
                      className="adm-icon-btn adm-icon-btn--sm adm-icon-btn--danger"
                      onClick={() => setDeleteTarget(skill)}
                      aria-label={`Supprimer la compétence ${skill.name}`}
                      title="Supprimer"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {skill.description ? <p className="adm-edit-item__summary">{skill.description}</p> : <p className="adm-muted-note">Aucune description.</p>}
              </div>
            </article>
          ))}
        </div>
      )}

      {modal.open ? (
        <SkillModal
          skill={modal.skill}
          onClose={() => setModal({ open: false, skill: null })}
          onSaved={(saved) => {
            if (modal.skill) {
              onChange(skills.map((item) => (item.id === saved.id ? saved : item)));
              notify('Compétence mise à jour.', 'success');
            } else {
              onChange([...skills, saved]);
              notify('Compétence ajoutée.', 'success');
            }
            setModal({ open: false, skill: null });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        eyebrow="Suppression"
        title="Supprimer cette compétence ?"
        confirmLabel="Supprimer la compétence"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        <p>
          La compétence <strong>{deleteTarget?.name}</strong> disparaîtra immédiatement de la section Savoir-faire.
        </p>
      </ConfirmDialog>
    </>
  );
}

function SkillModal({ skill, onClose, onSaved }: { skill: Skill | null; onClose: () => void; onSaved: (saved: Skill) => void }) {
  const [name, setName] = useState(skill?.name ?? '');
  const [category, setCategory] = useState(skill?.category ?? '');
  const [description, setDescription] = useState(skill?.description ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (name.trim().length < 2) {
      setError('Le nom de la compétence est obligatoire (2 caractères minimum).');
      return;
    }
    setSaving(true);
    try {
      const payload = { name: name.trim(), category: category.trim(), description: description.trim() };
      const saved = skill
        ? await adminApi<Skill>(`/skills/${skill.id}`, { method: 'PATCH', body: payload })
        : await adminApi<Skill>('/skills', { method: 'POST', body: payload });
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’enregistrer la compétence.'));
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
      eyebrow={skill ? 'Compétence' : 'Nouvelle expertise'}
      title={skill ? 'Modifier la compétence' : 'Ajouter une compétence'}
      size="md"
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--md" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button type="submit" form="adm-skill-form" className="adm-btn adm-btn--primary adm-btn--md" disabled={saving}>
            {saving ? 'Enregistrement…' : skill ? 'Enregistrer' : 'Ajouter la compétence'}
          </button>
        </>
      }
    >
      <form id="adm-skill-form" className="adm-form" onSubmit={handleSubmit} noValidate>
        <TextField label="Nom de la compétence" value={name} onChange={setName} maxLength={120} required placeholder="Développement Fullstack" />
        <TextField
          label="Catégorie"
          value={category}
          onChange={setCategory}
          maxLength={80}
          placeholder="Développement"
          hint="Courte étiquette affichée au-dessus de la description."
        />
        <TextAreaField
          label="Description"
          value={description}
          onChange={setDescription}
          maxLength={800}
          rows={5}
          placeholder="Expliquez concrètement ce que vous savez faire."
        />
        {error ? <div className="adm-form-alert" role="alert">{error}</div> : null}
      </form>
    </Dialog>
  );
}