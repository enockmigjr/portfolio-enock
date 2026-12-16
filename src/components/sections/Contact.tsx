import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Clock, Copy, Download, Loader2, MapPin, Send } from 'lucide-react';
import type { Settings } from '../../../shared/types';
import { getVisitorId, trackEvent } from '../../lib/analytics';
import { sendContact } from '../../lib/api';
import { formatClock, phoneHref } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import { Magnetic } from '../Magnetic';
import { Reveal } from '../Reveal';

interface FormState {
  name: string;
  email: string;
  company: string;
  subject: string;
  message: string;
  website: string;
}

const EMPTY_FORM: FormState = { name: '', email: '', company: '', subject: '', message: '', website: '' };

const SUBJECTS = ['Site web', 'Application web', 'Logiciel de bureau', 'Application mobile', 'Intégration IA', 'Autre / Je ne sais pas encore'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function Contact({ settings }: { settings: Settings }) {
  const now = useNow(1000);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [serverError, setServerError] = useState('');
  const [successInfo, setSuccessInfo] = useState({ name: '', email: '' });
  const [copied, setCopied] = useState(false);
  const successRef = useRef<HTMLHeadingElement>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    if (status === 'success') successRef.current?.focus({ preventScroll: true });
  }, [status]);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: undefined }));
    if (status === 'error') {
      setStatus('idle');
      setServerError('');
    }
  };

  const validate = (): Partial<Record<keyof FormState, string>> => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) next.name = 'Indiquez votre nom (2 caractères minimum).';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Indiquez une adresse e-mail valide.';
    if (form.message.trim().length < 10) next.message = 'Détaillez un peu votre projet (10 caractères minimum).';
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'submitting') return;
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      const firstField = ['name', 'email', 'message'].find((field) => validation[field as keyof FormState]);
      if (firstField) document.getElementById(`contact-${firstField}`)?.focus();
      return;
    }

    setStatus('submitting');
    setServerError('');
    try {
      const result = await sendContact({
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        subject: form.subject,
        message: form.message.trim(),
        visitorId: getVisitorId(),
        website: form.website,
      });
      if (!result.ok) throw new Error('Envoi impossible.');
      setSuccessInfo({ name: form.name.trim().split(' ')[0] || '', email: form.email.trim() });
      setForm(EMPTY_FORM);
      setStatus('success');
    } catch (error) {
      setStatus('error');
      setServerError(error instanceof Error ? error.message : 'Le message n’a pas pu être envoyé. Réessayez ou écrivez directement par e-mail.');
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(settings.email);
      setCopied(true);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const clock = formatClock(settings.timezone, now);

  return (
    <section id="contact" className="section section--dark contact" aria-labelledby="contact-title">
      <div className="contact__glow" aria-hidden="true" />
      <div className="contact__ghost" aria-hidden="true">
        PARLONS-EN
      </div>
      <div className="container">
        <Reveal>
          <div className="section-head__meta contact__meta">
            <span className="section-head__index">(07)</span>
            <span className="section-head__label">Contact</span>
            <span className="section-head__rule" />
            <span className="section-head__aside">Réponse rapide, sans langue de bois</span>
          </div>
        </Reveal>

        <div className="contact__grid">
          <div className="contact__info">
            <Reveal>
              <h2 className="contact__title" id="contact-title">
                <span className="contact__title-line">{settings.contactTitle}</span>
                <em>{settings.contactItalic}</em>
              </h2>
              <p className="contact__text">{settings.contactText}</p>
            </Reveal>

            <Reveal className="contact__details" delay={100}>
              <div className="contact__row">
                <span className="contact__row-label">E-mail</span>
                <div className="contact__row-value contact__row-value--email">
                  <a href={`mailto:${settings.email}`} onClick={() => trackEvent('email_click', 'contact')}>
                    {settings.email}
                  </a>
                  <button type="button" className="copy-btn" onClick={copyEmail} aria-label="Copier l’adresse e-mail">
                    {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    <span aria-live="polite">{copied ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>
              </div>

              <div className="contact__row">
                <span className="contact__row-label">Téléphone</span>
                <div className="contact__row-value">
                  <a href={phoneHref(settings.phone)} onClick={() => trackEvent('phone_click', 'contact')}>
                    {settings.phone}
                  </a>
                  <span className="contact__row-note">Cotonou, Bénin</span>
                </div>
              </div>

              <div className="contact__row">
                <span className="contact__row-label">Localisation</span>
                <div className="contact__row-value">
                  <span className="contact__inline">
                    <MapPin size={17} strokeWidth={1.9} aria-hidden="true" /> {settings.location}
                  </span>
                  <span className="contact__row-note contact__clock">
                    <Clock size={14} strokeWidth={1.9} aria-hidden="true" /> {clock} sur place
                  </span>
                </div>
              </div>

              <div className="contact__row">
                <span className="contact__row-label">Disponibilité</span>
                <div className="contact__row-value">
                  <span className="contact__inline">
                    <span className="status-dot status-dot--acid" aria-hidden="true" /> {settings.availability}
                  </span>
                </div>
              </div>
            </Reveal>

            <Reveal className="contact__cv" delay={160}>
              <a href={settings.cvUrl} download className="btn-pill btn-pill--ghost" onClick={() => trackEvent('cv_download', 'contact')}>
                <span>Télécharger le CV complet</span>
                <Download size={17} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </Reveal>
          </div>

          <Reveal className="contact__form-wrap" delay={120}>
            <div className="contact-form-card">
              {status === 'success' ? (
                <div className="contact-success" role="status">
                  <span className="contact-success__icon" aria-hidden="true">
                    <Check size={30} strokeWidth={2.4} />
                  </span>
                  <p className="eyebrow">Message bien reçu</p>
                  <h3 className="contact-success__title" ref={successRef} tabIndex={-1}>
                    Merci{successInfo.name ? ` ${successInfo.name}` : ''}, <em>c’est envoyé.</em>
                  </h3>
                  <p className="contact-success__text">
                    Votre message est arrivé directement dans ma boîte. Je reviens vers vous rapidement à l’adresse{' '}
                    <strong>{successInfo.email}</strong>.
                  </p>
                  <button type="button" className="btn-pill btn-pill--outline-dark" onClick={() => setStatus('idle')}>
                    <span>Envoyer un autre message</span>
                    <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <form className="contact-form" onSubmit={handleSubmit} noValidate>
                  <div className="contact-form__head">
                    <h3>
                      Parlez-moi de <em>votre projet.</em>
                    </h3>
                    <p>Remplissez ce formulaire, je vous réponds personnellement.</p>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="contact-name">
                        Nom complet <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Ex. Awa Dossou"
                        value={form.name}
                        onChange={(event) => updateField('name', event.target.value)}
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={errors.name ? 'contact-name-error' : undefined}
                        required
                      />
                      {errors.name ? (
                        <p className="form-error" id="contact-name-error">
                          {errors.name}
                        </p>
                      ) : null}
                    </div>

                    <div className="form-field">
                      <label htmlFor="contact-email">
                        E-mail <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="vous@exemple.com"
                        value={form.email}
                        onChange={(event) => updateField('email', event.target.value)}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'contact-email-error' : undefined}
                        required
                      />
                      {errors.email ? (
                        <p className="form-error" id="contact-email-error">
                          {errors.email}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor="contact-company">Entreprise / structure</label>
                      <input
                        id="contact-company"
                        name="company"
                        type="text"
                        autoComplete="organization"
                        placeholder="Optionnel"
                        value={form.company}
                        onChange={(event) => updateField('company', event.target.value)}
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="contact-subject">Type de projet</label>
                      <select id="contact-subject" name="subject" value={form.subject} onChange={(event) => updateField('subject', event.target.value)}>
                        <option value="">Choisir (optionnel)</option>
                        {SUBJECTS.map((subject) => (
                          <option value={subject} key={subject}>
                            {subject}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-field">
                    <label htmlFor="contact-message">
                      Votre message <span aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={5}
                      placeholder="Parlez-moi de votre idée, de votre besoin ou de votre échéance…"
                      value={form.message}
                      onChange={(event) => updateField('message', event.target.value)}
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={errors.message ? 'contact-message-error' : 'contact-message-hint'}
                      required
                    />
                    {errors.message ? (
                      <p className="form-error" id="contact-message-error">
                        {errors.message}
                      </p>
                    ) : (
                      <p className="form-hint" id="contact-message-hint">
                        Plus vous êtes précis, plus ma réponse sera utile.
                      </p>
                    )}
                  </div>

                  <div className="hp-field" aria-hidden="true">
                    <label htmlFor="contact-website">Site web</label>
                    <input
                      id="contact-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.website}
                      onChange={(event) => updateField('website', event.target.value)}
                    />
                  </div>

                  {status === 'error' ? (
                    <div className="form-alert" role="alert">
                      {serverError}
                    </div>
                  ) : null}

                  <div className="contact-form__submit">
                    <Magnetic>
                      <button type="submit" className="btn-pill btn-pill--acid btn-submit" disabled={status === 'submitting'}>
                        {status === 'submitting' ? (
                          <>
                            <Loader2 size={18} className="spin" aria-hidden="true" />
                            <span>Envoi en cours…</span>
                          </>
                        ) : (
                          <>
                            <span>Envoyer le message</span>
                            <Send size={17} strokeWidth={2.2} aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </Magnetic>
                    <p className="contact-form__privacy">Vos informations restent confidentielles et servent uniquement à vous répondre.</p>
                  </div>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}