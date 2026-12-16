import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { AdminUser } from '../../../shared/types';
import { useNow } from '../../lib/hooks';
import { formatClock, formatNumber } from '../../lib/format';
import { adminApi, errorMessage, requestPulseRefresh } from '../adminApi';
import { ActionButton, Avatar, ConfirmDialog, Field, PageHeader, useToast } from '../ui';

interface SettingsProps {
  user: AdminUser;
  onUserUpdated: (user: AdminUser) => void;
}

interface PurgeResult {
  ok: boolean;
  days: number;
  deleted: { visits: number; pageviews: number; events: number; visitors: number };
}

export function Settings({ user, onUserUpdated }: SettingsProps) {
  const { notify } = useToast();
  const now = useNow(1000);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [accountError, setAccountError] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [revoking, setRevoking] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const [purgeDays, setPurgeDays] = useState('90');
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);
  const [lastPurge, setLastPurge] = useState<PurgeResult | null>(null);
  const [purgeError, setPurgeError] = useState('');

  const nameId = useId();
  const emailId = useId();
  const currentId = useId();
  const newId = useId();
  const confirmId = useId();
  const purgeId = useId();

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
  }, [user]);

  const accountDirty = name.trim() !== user.name || email.trim().toLowerCase() !== user.email.toLowerCase();

  const handleAccountSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingAccount) return;
    setAccountError('');
    if (name.trim().length < 2) {
      setAccountError('Le nom doit contenir au moins 2 caractères.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setAccountError('Renseignez une adresse e-mail valide.');
      return;
    }
    setSavingAccount(true);
    try {
      const result = await adminApi<{ user: AdminUser }>('/account', {
        method: 'PATCH',
        body: { name: name.trim(), email: email.trim().toLowerCase() },
      });
      onUserUpdated(result.user);
      notify('Informations du compte mises à jour.', 'success');
    } catch (caught) {
      setAccountError(errorMessage(caught, 'Impossible de mettre à jour le compte.'));
    } finally {
      setSavingAccount(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingPassword) return;
    setPasswordError('');
    if (!currentPassword) {
      setPasswordError('Renseignez votre mot de passe actuel.');
      return;
    }
    if (newPassword.length < 10) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins 10 caractères.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins une lettre et un chiffre.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choisissez un mot de passe différent de l’actuel.');
      return;
    }
    setSavingPassword(true);
    try {
      await adminApi<{ ok: boolean }>('/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Mot de passe modifié. Les autres sessions ont été déconnectées.', 'success');
    } catch (caught) {
      setPasswordError(errorMessage(caught, 'Impossible de modifier le mot de passe.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevoke = async () => {
    if (revoking) return;
    setRevoking(true);
    try {
      const result = await adminApi<{ ok: boolean; revoked: number }>('/sessions/revoke-others', { method: 'POST' });
      setRevokeOpen(false);
      notify(
        result.revoked > 0
          ? `${result.revoked} autre${result.revoked > 1 ? 's' : ''} session${result.revoked > 1 ? 's' : ''} déconnectée${result.revoked > 1 ? 's' : ''}.`
          : 'Aucune autre session active à déconnecter.',
        'success'
      );
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de révoquer les autres sessions.'), 'error');
    } finally {
      setRevoking(false);
    }
  };

  const parsedPurgeDays = Number(purgeDays);
  const purgeValid = Number.isInteger(parsedPurgeDays) && parsedPurgeDays >= 1 && parsedPurgeDays <= 3650;

  const handlePurge = async () => {
    if (purging || !purgeValid) return;
    setPurging(true);
    setPurgeError('');
    try {
      const result = await adminApi<PurgeResult>('/maintenance/purge', {
        method: 'POST',
        body: { days: parsedPurgeDays },
      });
      setLastPurge(result);
      setPurgeOpen(false);
      requestPulseRefresh();
      const total = result.deleted.visits + result.deleted.pageviews + result.deleted.events + result.deleted.visitors;
      notify(
        total > 0
          ? `Purge terminée : ${formatNumber(total)} enregistrement${total > 1 ? 's' : ''} supprimé${total > 1 ? 's' : ''}.`
          : 'Purge terminée : aucune donnée plus ancienne que la période choisie.',
        'success'
      );
    } catch (caught) {
      setPurgeError(errorMessage(caught, 'La purge a échoué.'));
      setPurgeOpen(false);
      notify(errorMessage(caught, 'La purge a échoué.'), 'error');
    } finally {
      setPurging(false);
    }
  };

  const passwordStrength = (() => {
    if (!newPassword) return { score: 0, label: 'Aucun mot de passe saisi' };
    let score = 0;
    if (newPassword.length >= 10) score += 1;
    if (newPassword.length >= 14) score += 1;
    if (/[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword)) score += 1;
    if (/[^A-Za-z0-9]/.test(newPassword)) score += 1;
    const labels = ['Trop court', 'Acceptable', 'Correct', 'Solide', 'Excellent'];
    return { score, label: labels[Math.min(score, 4)] };
  })();

  return (
    <div className="adm-page adm-settings">
      <PageHeader
        eyebrow="Compte & sécurité"
        title="Réglages"
        description="Gérez vos identifiants d’administration, la sécurité de votre session et la conservation des données de mesure. Ces réglages ne modifient pas le contenu public du portfolio."
      />

      <div className="adm-settings-grid">
        <div className="adm-settings-col">
          <section className="adm-card adm-set-card" aria-labelledby="adm-account-title">
            <header className="adm-set-card__head">
              <span className="adm-set-card__icon adm-set-card__icon--cobalt" aria-hidden="true">
                <UserRound size={20} />
              </span>
              <div>
                <p className="adm-card__eyebrow">Identité</p>
                <h2 id="adm-account-title" className="adm-card__title adm-card__title--sm">
                  Compte administrateur
                </h2>
              </div>
            </header>
            <div className="adm-set-profile">
              <Avatar label={user.name} seed={user.email} size="lg" />
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
                <small>
                  Session ouverte · {formatClock('Africa/Porto-Novo', now)} (Cotonou)
                </small>
              </div>
            </div>
            <form className="adm-form" onSubmit={handleAccountSubmit} noValidate>
              <Field label="Nom affiché" htmlFor={nameId} required>
                <input
                  id={nameId}
                  className="adm-input"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={savingAccount}
                />
              </Field>
              <Field label="Adresse e-mail de connexion" htmlFor={emailId} required hint="Utilisée pour vous connecter à l’administration.">
                <div className="adm-input-icon">
                  <Mail size={17} aria-hidden="true" />
                  <input
                    id={emailId}
                    className="adm-input"
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={200}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={savingAccount}
                  />
                </div>
              </Field>
              {accountError ? (
                <div className="adm-form-alert" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{accountError}</span>
                </div>
              ) : null}
              <div className="adm-form__actions">
                <ActionButton
                  type="submit"
                  icon={<Save size={16} aria-hidden="true" />}
                  loading={savingAccount}
                  disabled={!accountDirty}
                >
                  Enregistrer les modifications
                </ActionButton>
                {accountDirty ? (
                  <button
                    type="button"
                    className="adm-link-btn"
                    onClick={() => {
                      setName(user.name);
                      setEmail(user.email);
                      setAccountError('');
                    }}
                    disabled={savingAccount}
                  >
                    Annuler
                  </button>
                ) : null}
              </div>
            </form>
          </section>

          <section className="adm-card adm-set-card" aria-labelledby="adm-password-title">
            <header className="adm-set-card__head">
              <span className="adm-set-card__icon adm-set-card__icon--acid" aria-hidden="true">
                <KeyRound size={20} />
              </span>
              <div>
                <p className="adm-card__eyebrow">Sécurité</p>
                <h2 id="adm-password-title" className="adm-card__title adm-card__title--sm">
                  Mot de passe
                </h2>
              </div>
            </header>
            <p className="adm-set-card__lead">
              Le mot de passe est stocké sous forme de condensat scrypt, jamais en clair. Le changer déconnecte automatiquement toutes les autres sessions.
            </p>
            <form className="adm-form" onSubmit={handlePasswordSubmit} noValidate>
              <Field label="Mot de passe actuel" htmlFor={currentId} required>
                <div className="adm-input-icon">
                  <Lock size={17} aria-hidden="true" />
                  <input
                    id={currentId}
                    className="adm-input"
                    type="password"
                    autoComplete="current-password"
                    maxLength={200}
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    disabled={savingPassword}
                  />
                </div>
              </Field>
              <div className="adm-form__row">
                <Field
                  label="Nouveau mot de passe"
                  htmlFor={newId}
                  required
                  hint="10 caractères minimum, avec au moins une lettre et un chiffre."
                >
                  <input
                    id={newId}
                    className="adm-input"
                    type="password"
                    autoComplete="new-password"
                    maxLength={200}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    disabled={savingPassword}
                  />
                </Field>
                <Field label="Confirmer le nouveau mot de passe" htmlFor={confirmId} required error={Boolean(confirmPassword) && confirmPassword !== newPassword}>
                  <input
                    id={confirmId}
                    className="adm-input"
                    type="password"
                    autoComplete="new-password"
                    maxLength={200}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    disabled={savingPassword}
                  />
                </Field>
              </div>
              {newPassword ? (
                <div className="adm-strength" aria-live="polite">
                  <div className="adm-strength__bars" aria-hidden="true">
                    {[0, 1, 2, 3].map((index) => (
                      <i key={index} className={index < passwordStrength.score ? 'is-on' : ''} />
                    ))}
                  </div>
                  <span>
                    Robustesse : <strong>{passwordStrength.label}</strong>
                  </span>
                </div>
              ) : null}
              {passwordError ? (
                <div className="adm-form-alert" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{passwordError}</span>
                </div>
              ) : null}
              <div className="adm-form__actions">
                <ActionButton
                  type="submit"
                  icon={<ShieldCheck size={16} aria-hidden="true" />}
                  loading={savingPassword}
                  disabled={!currentPassword || !newPassword || !confirmPassword}
                >
                  Modifier le mot de passe
                </ActionButton>
              </div>
            </form>
          </section>
        </div>

        <div className="adm-settings-col">
          <section className="adm-card adm-set-card" aria-labelledby="adm-sessions-title">
            <header className="adm-set-card__head">
              <span className="adm-set-card__icon adm-set-card__icon--ink" aria-hidden="true">
                <ShieldCheck size={20} />
              </span>
              <div>
                <p className="adm-card__eyebrow">Sessions</p>
                <h2 id="adm-sessions-title" className="adm-card__title adm-card__title--sm">
                  Sessions administrateur
                </h2>
              </div>
            </header>
            <p className="adm-set-card__lead">
              La session en cours est protégée par un cookie HttpOnly, SameSite strict et une empreinte SHA-256 côté serveur. Les autres sessions peuvent être révoquées immédiatement.
            </p>
            <ul className="adm-secure-list">
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Cookie de session inaccessible au JavaScript</span>
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Mutations protégées contre les requêtes intersites</span>
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Limitation des tentatives de connexion par adresse</span>
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Adresses IP des visiteurs jamais conservées en clair</span>
              </li>
            </ul>
            <div className="adm-set-card__actions">
              <ActionButton variant="ghost" icon={<Lock size={16} aria-hidden="true" />} onClick={() => setRevokeOpen(true)}>
                Déconnecter les autres sessions
              </ActionButton>
            </div>
          </section>

          <section className="adm-card adm-set-card adm-set-card--danger" aria-labelledby="adm-data-title">
            <header className="adm-set-card__head">
              <span className="adm-set-card__icon adm-set-card__icon--flame" aria-hidden="true">
                <Database size={20} />
              </span>
              <div>
                <p className="adm-card__eyebrow">Données & confidentialité</p>
                <h2 id="adm-data-title" className="adm-card__title adm-card__title--sm">
                  Conservation des mesures
                </h2>
              </div>
            </header>
            <p className="adm-set-card__lead">
              La mesure d’audience est first-party : ni cookie publicitaire, ni revente de données. Les visiteurs identifiés ne le sont que via le formulaire de contact. Vous pouvez purger les visites, pages vues et événements plus anciens qu’une durée choisie.
            </p>
            <div className="adm-purge">
              <Field label="Purger les données de mesure plus anciennes que" htmlFor={purgeId} hint="Entre 1 et 3650 jours. Les messages reçus et les fiches identifiées ne sont pas supprimés.">
                <div className="adm-purge__control">
                  <input
                    id={purgeId}
                    className="adm-input"
                    type="number"
                    min={1}
                    max={3650}
                    step={1}
                    inputMode="numeric"
                    value={purgeDays}
                    onChange={(event) => setPurgeDays(event.target.value)}
                  />
                  <span>jours</span>
                </div>
              </Field>
              <ActionButton
                variant="danger"
                icon={<Trash2 size={16} aria-hidden="true" />}
                onClick={() => setPurgeOpen(true)}
                disabled={!purgeValid || purging}
              >
                Lancer la purge
              </ActionButton>
            </div>
            {!purgeValid ? <p className="adm-field__error">Indiquez un nombre entier de jours compris entre 1 et 3650.</p> : null}
            {purgeError ? (
              <div className="adm-form-alert" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{purgeError}</span>
              </div>
            ) : null}
            {lastPurge ? (
              <div className="adm-purge-result" role="status">
                <p>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  Dernière purge · données antérieures à <strong>{formatNumber(lastPurge.days)} jour{lastPurge.days > 1 ? 's' : ''}</strong>
                </p>
                <ul>
                  <li>
                    <strong>{formatNumber(lastPurge.deleted.visits)}</strong> visite{lastPurge.deleted.visits > 1 ? 's' : ''}
                  </li>
                  <li>
                    <strong>{formatNumber(lastPurge.deleted.pageviews)}</strong> page{lastPurge.deleted.pageviews > 1 ? 's' : ''} vue{lastPurge.deleted.pageviews > 1 ? 's' : ''}
                  </li>
                  <li>
                    <strong>{formatNumber(lastPurge.deleted.events)}</strong> événement{lastPurge.deleted.events > 1 ? 's' : ''}
                  </li>
                  <li>
                    <strong>{formatNumber(lastPurge.deleted.visitors)}</strong> visiteur{lastPurge.deleted.visitors > 1 ? 's' : ''} anonyme{lastPurge.deleted.visitors > 1 ? 's' : ''}
                  </li>
                </ul>
              </div>
            ) : null}
          </section>

          <div className="adm-set-note">
            <strong>Besoin de modifier le portfolio ?</strong>
            <p>
              Les textes, expériences, chantiers, compétences et formations se modifient depuis la rubrique Contenus. Les changements sont immédiatement visibles sur le site public.
            </p>
            <Link to="/admin/content" className="adm-link">
              Ouvrir la gestion des contenus
            </Link>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={revokeOpen}
        eyebrow="Sécurité des sessions"
        title="Déconnecter les autres sessions ?"
        confirmLabel="Déconnecter les autres sessions"
        loading={revoking}
        onConfirm={() => void handleRevoke()}
        onClose={() => {
          if (!revoking) setRevokeOpen(false);
        }}
      >
        <p>
          Toutes les autres sessions administrateur seront révoquées immédiatement. Votre session actuelle reste active : vous ne serez pas déconnecté de ce navigateur.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={purgeOpen}
        eyebrow="Confidentialité"
        title={`Purger les données de plus de ${purgeValid ? parsedPurgeDays : 90} jours ?`}
        confirmLabel="Purger définitivement"
        danger
        loading={purging}
        onConfirm={() => void handlePurge()}
        onClose={() => {
          if (!purging) setPurgeOpen(false);
        }}
      >
        <p>
          Les visites, pages vues et événements antérieurs à <strong>{purgeValid ? parsedPurgeDays : 90} jours</strong> seront supprimés de la base, ainsi que les fiches de visiteurs anonymes devenues vides.
        </p>
        <p className="adm-confirm__note">
          Les messages reçus, les fiches identifiées et tout le contenu du portfolio sont conservés. Cette opération est irréversible.
        </p>
      </ConfirmDialog>
    </div>
  );
}