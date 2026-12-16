import { useId, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';
import type { AdminUser } from '../../shared/types';
import { formatClock } from '../lib/format';
import { useNow } from '../lib/hooks';
import { adminLogin, errorMessage } from './adminApi';
import { ActionButton, Field } from './ui';

interface LoginProps {
  onSuccess: (user: AdminUser) => void;
  expired?: boolean;
}

export function Login({ onSuccess, expired = false }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const passwordId = useId();
  const now = useNow(1000);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setError('');

    if (!email.trim()) {
      setError('Renseignez votre adresse e-mail.');
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      setError('Renseignez votre mot de passe.');
      passwordRef.current?.focus();
      return;
    }

    setLoading(true);
    try {
      const result = await adminLogin(email.trim(), password);
      onSuccess(result.user);
    } catch (caught) {
      setError(errorMessage(caught, 'Connexion impossible. Réessayez dans un instant.'));
      setLoading(false);
      passwordRef.current?.focus();
      passwordRef.current?.select();
    }
  };

  return (
    <div className="adm-login">
      <section className="adm-login__stage" aria-hidden="true">
        <div className="adm-login__stage-grid" />
        <div className="adm-login__stage-glow" />
        <div className="adm-login__stage-top">
          <span className="adm-login__mark">EMJ<sup>©</sup></span>
          <span className="adm-login__stage-tag">Espace privé · Administration</span>
        </div>
        <div className="adm-login__stage-copy">
          <p className="adm-login__stage-eyebrow">Portfolio · Édition 2027</p>
          <p className="adm-login__stage-title">
            BIG
            <br />
            <em>2027</em>
          </p>
          <p className="adm-login__stage-text">
            Le cockpit du portfolio : visiteurs, messages et contenus réunis au même endroit, en toute simplicité.
          </p>
        </div>
        <div className="adm-login__stage-ghost">EMJ</div>
        <div className="adm-login__stage-foot">
          <span>Cotonou, Bénin</span>
          <span className="adm-login__stage-clock">{formatClock('Africa/Porto-Novo', now)}</span>
        </div>
      </section>

      <section className="adm-login__panel">
        <div className="adm-login__card">
          <div className="adm-login__mobile-brand">
            <span className="adm-login__mark">EMJ<sup>©</sup></span>
            <span className="adm-login__stage-tag">Administration</span>
          </div>
          <p className="adm-eyebrow">Administration</p>
          <h1 className="adm-login__title">
            Content de vous <em>revoir.</em>
          </h1>
          <p className="adm-login__lead">
            Connectez-vous pour piloter le contenu du portfolio, suivre les visiteurs et répondre aux messages.
          </p>

          {expired ? (
            <div className="adm-notice adm-notice--info" role="status">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>Votre session a expiré. Reconnectez-vous pour continuer.</span>
            </div>
          ) : null}

          <form className="adm-login__form" onSubmit={handleSubmit} noValidate>
            <Field label="Adresse e-mail" htmlFor={emailId} required>
              <div className="adm-input-icon">
                <Mail size={17} aria-hidden="true" />
                <input
                  ref={emailRef}
                  id={emailId}
                  name="email"
                  type="email"
                  className="adm-input"
                  placeholder="vous@exemple.com"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={loading}
                  data-autofocus="true"
                />
              </div>
            </Field>

            <Field label="Mot de passe" htmlFor={passwordId} required>
              <div className="adm-input-icon adm-input-icon--action">
                <Lock size={17} aria-hidden="true" />
                <input
                  ref={passwordRef}
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="adm-input"
                  placeholder="Votre mot de passe"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="adm-input-icon__toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </Field>

            {error ? (
              <div className="adm-form-alert" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <ActionButton
              type="submit"
              loading={loading}
              icon={<LogIn size={17} aria-hidden="true" />}
              className="adm-btn--block adm-login__submit"
            >
              {loading ? 'Connexion…' : 'Se connecter'}
            </ActionButton>
          </form>

          <div className="adm-login__foot">
            <a href="/" className="adm-login__back">
              <ArrowLeft size={15} aria-hidden="true" />
              Retour au portfolio
            </a>
            <span className="adm-login__secure">
              <Lock size={12} aria-hidden="true" />
              Connexion chiffrée · Cookie sécurisé
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}