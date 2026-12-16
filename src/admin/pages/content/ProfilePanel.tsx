import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Plus, RotateCcw, Save, Sparkles, Trash2 } from 'lucide-react';
import type { BigPillar, Settings } from '../../../../shared/types';
import { adminApi, errorMessage } from '../../adminApi';
import { ActionButton, Field, useToast } from '../../ui';
import { FormSection, TextAreaField, TextField } from './fields';

interface ProfilePanelProps {
  settings: Settings;
  onSaved: (settings: Settings) => void;
}

export function ProfilePanel({ settings, onSaved }: ProfilePanelProps) {
  const { notify } = useToast();
  const [draft, setDraft] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(settings), [draft, settings]);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  const setPillar = (index: number, patch: Partial<BigPillar>) => {
    setDraft((previous) => ({
      ...previous,
      bigPillars: previous.bigPillars.map((pillar, i) => (i === index ? { ...pillar, ...patch } : pillar)),
    }));
  };

  const addPillar = () => {
    setDraft((previous) =>
      previous.bigPillars.length >= 4
        ? previous
        : { ...previous, bigPillars: [...previous.bigPillars, { title: '', text: '' }] }
    );
  };

  const removePillar = (index: number) => {
    setDraft((previous) => ({
      ...previous,
      bigPillars: previous.bigPillars.length <= 1 ? previous.bigPillars : previous.bigPillars.filter((_, i) => i !== index),
    }));
  };

  const handleReset = () => {
    setDraft(settings);
    setError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const saved = await adminApi<Settings>('/settings', { method: 'PATCH', body: draft });
      onSaved(saved);
      setDraft(saved);
      notify('Contenu du portfolio enregistré. Les changements sont en ligne.', 'success');
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’enregistrer les contenus. Vérifiez les champs puis réessayez.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="adm-edit" onSubmit={handleSubmit} noValidate>
      <div className="adm-edit__intro">
        <div>
          <h2 className="adm-edit__title">Profil, page d’accueil & chapitre {draft.bigYear || '2027'}</h2>
          <p>
            Tous les textes de la page publique : identité, hero, biographie, manifeste BIG 2027, contact et référencement. Chaque modification est publiée dès l’enregistrement.
          </p>
        </div>
        <span className={`adm-dirty-pill ${dirty ? 'is-dirty' : ''}`}>
          <i aria-hidden="true" />
          {dirty ? 'Modifications non enregistrées' : 'Tout est à jour'}
        </span>
      </div>

      <FormSection eyebrow="Identité" title="Profil & coordonnées" columns={2}>
        <TextField label="Nom complet" value={draft.name} onChange={(value) => set('name', value)} maxLength={120} required />
        <TextField label="Prénom court" value={draft.shortName} onChange={(value) => set('shortName', value)} maxLength={60} required />
        <TextField label="Initiales (logo)" value={draft.initials} onChange={(value) => set('initials', value)} maxLength={6} required hint="2 à 4 lettres idéalement." />
        <TextField label="Rôle affiché" value={draft.role} onChange={(value) => set('role', value)} maxLength={120} required />
        <TextField
          label="Spécialité"
          value={draft.specialty}
          onChange={(value) => set('specialty', value)}
          maxLength={160}
          required
          className="adm-form__span"
        />
        <TextField label="E-mail public" type="email" value={draft.email} onChange={(value) => set('email', value)} maxLength={200} required />
        <TextField label="Téléphone" type="tel" value={draft.phone} onChange={(value) => set('phone', value)} maxLength={40} required />
        <TextField label="Localisation" value={draft.location} onChange={(value) => set('location', value)} maxLength={120} required />
        <TextField
          label="Fuseau horaire"
          value={draft.timezone}
          onChange={(value) => set('timezone', value)}
          maxLength={64}
          required
          mono
          hint="Format IANA, ex. Africa/Porto-Novo."
        />
        <TextField label="Disponibilité" value={draft.availability} onChange={(value) => set('availability', value)} maxLength={160} />
        <TextField label="Langues" value={draft.languages} onChange={(value) => set('languages', value)} maxLength={120} hint="Séparées par des virgules si besoin." />
        <TextField
          label="Lien du CV (PDF)"
          value={draft.cvUrl}
          onChange={(value) => set('cvUrl', value)}
          maxLength={300}
          required
          mono
          hint="Chemin public, par exemple /cv/CV_Enock_Mignanwande.pdf."
          className="adm-form__span"
        />
      </FormSection>

      <FormSection eyebrow="Page d’accueil" title="Hero" columns={2}>
        <TextField label="Surtitre" value={draft.heroKicker} onChange={(value) => set('heroKicker', value)} maxLength={200} className="adm-form__span" />
        <TextField label="Titre — ligne 1" value={draft.heroLine1} onChange={(value) => set('heroLine1', value)} maxLength={60} required />
        <TextField label="Titre — ligne 2" value={draft.heroLine2} onChange={(value) => set('heroLine2', value)} maxLength={60} required />
        <TextField
          label="Titre — ligne italique"
          value={draft.heroLineItalic}
          onChange={(value) => set('heroLineItalic', value)}
          maxLength={80}
          required
          className="adm-form__span"
        />
        <TextAreaField
          label="Description du hero"
          value={draft.heroDescription}
          onChange={(value) => set('heroDescription', value)}
          maxLength={600}
          rows={4}
          required
          className="adm-form__span"
        />
      </FormSection>

      <FormSection eyebrow="À propos" title="Biographie">
        <TextField label="Titre de la section" value={draft.aboutTitle} onChange={(value) => set('aboutTitle', value)} maxLength={220} required />
        <TextAreaField label="Biographie principale" value={draft.bio} onChange={(value) => set('bio', value)} maxLength={1200} rows={5} required />
        <TextAreaField
          label="Paragraphe complémentaire"
          value={draft.aboutExtra}
          onChange={(value) => set('aboutExtra', value)}
          maxLength={1200}
          rows={4}
        />
      </FormSection>

      <section className="adm-card adm-set-card adm-big-card">
        <header className="adm-edit-section__head">
          <div>
            <p className="adm-card__eyebrow">Signature</p>
            <h2 className="adm-card__title adm-card__title--sm">Chapitre BIG {draft.bigYear || '2027'}</h2>
          </div>
          <span className="adm-big-chip">
            <Sparkles size={14} aria-hidden="true" />
            Section publique & statut du chapitre
          </span>
        </header>
        <div className="adm-form adm-form--grid">
          <TextField
            label="Année du chapitre"
            value={draft.bigYear}
            onChange={(value) => set('bigYear', value.replace(/[^0-9]/g, '').slice(0, 4))}
            maxLength={4}
            required
            mono
            hint="4 chiffres. Le statut s’adapte avant et après le 1er janvier de cette année."
          />
          <TextField
            label="Surtitre du chapitre"
            value={draft.bigEyebrow}
            onChange={(value) => set('bigEyebrow', value)}
            maxLength={100}
            placeholder="Le prochain chapitre"
          />
          <TextAreaField
            label="Manifeste"
            value={draft.bigManifesto}
            onChange={(value) => set('bigManifesto', value)}
            maxLength={1200}
            rows={5}
            required
            className="adm-form__span"
          />
        </div>

        <div className="adm-pillars-editor">
          <div className="adm-pillars-editor__head">
            <div>
              <h3>Piliers du chapitre</h3>
              <p>De 1 à 4 piliers affichés dans la section BIG {draft.bigYear || '2027'} et sur la page dédiée.</p>
            </div>
            <button type="button" className="adm-add-line" onClick={addPillar} disabled={draft.bigPillars.length >= 4}>
              <Plus size={15} aria-hidden="true" />
              Ajouter un pilier
            </button>
          </div>
          <div className="adm-pillars-editor__list">
            {draft.bigPillars.map((pillar, index) => (
              <div key={index} className="adm-pillar-row">
                <span className="adm-pillar-row__num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="adm-pillar-row__fields">
                  <Field label="Titre du pilier" htmlFor={`adm-pillar-title-${index}`} required>
                    <input
                      id={`adm-pillar-title-${index}`}
                      className="adm-input"
                      type="text"
                      value={pillar.title}
                      maxLength={80}
                      onChange={(event) => setPillar(index, { title: event.target.value })}
                    />
                  </Field>
                  <Field
                    label="Texte du pilier"
                    htmlFor={`adm-pillar-text-${index}`}
                    required
                    count={{ value: pillar.text.length, max: 400 }}
                  >
                    <textarea
                      id={`adm-pillar-text-${index}`}
                      className="adm-textarea"
                      rows={3}
                      value={pillar.text}
                      maxLength={400}
                      onChange={(event) => setPillar(index, { text: event.target.value })}
                    />
                  </Field>
                </div>
                <button
                  type="button"
                  className="adm-icon-btn adm-icon-btn--sm adm-icon-btn--danger"
                  onClick={() => removePillar(index)}
                  disabled={draft.bigPillars.length <= 1}
                  aria-label={`Supprimer le pilier ${index + 1}`}
                  title={draft.bigPillars.length <= 1 ? 'Au moins un pilier est requis' : 'Supprimer ce pilier'}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FormSection eyebrow="Contact" title="Section de contact">
        <div className="adm-form adm-form--grid">
          <TextField label="Titre" value={draft.contactTitle} onChange={(value) => set('contactTitle', value)} maxLength={60} required />
          <TextField label="Ligne italique" value={draft.contactItalic} onChange={(value) => set('contactItalic', value)} maxLength={80} required />
          <TextAreaField
            label="Texte d’invitation"
            value={draft.contactText}
            onChange={(value) => set('contactText', value)}
            maxLength={600}
            rows={4}
            required
            className="adm-form__span"
          />
        </div>
      </FormSection>

      <FormSection eyebrow="Référencement" title="SEO & partage social">
        <TextField
          label="Titre SEO"
          value={draft.seoTitle}
          onChange={(value) => set('seoTitle', value)}
          maxLength={90}
          required
          hint="Entre 10 et 90 caractères. Affiché dans l’onglet du navigateur et les résultats de recherche."
        />
        <TextAreaField
          label="Description SEO"
          value={draft.seoDescription}
          onChange={(value) => set('seoDescription', value)}
          maxLength={200}
          rows={3}
          required
          hint="Entre 30 et 200 caractères. Utilisée pour les résultats de recherche et les aperçus de partage."
        />
      </FormSection>

      {error ? (
        <div className="adm-form-alert" role="alert">
          <AlertTriangle size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className={`adm-savebar ${dirty ? 'is-dirty' : ''}`}>
        <p>
          <i aria-hidden="true" />
          {dirty ? 'Des modifications ne sont pas encore enregistrées.' : 'Tous les contenus affichés sont à jour.'}
        </p>
        <div className="adm-savebar__actions">
          <ActionButton variant="ghost" icon={<RotateCcw size={15} aria-hidden="true" />} onClick={handleReset} disabled={!dirty || saving}>
            Annuler
          </ActionButton>
          <ActionButton type="submit" icon={<Save size={16} aria-hidden="true" />} loading={saving} disabled={!dirty}>
            Enregistrer et publier
          </ActionButton>
        </div>
      </div>
    </form>
  );
}