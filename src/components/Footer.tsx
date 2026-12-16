import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import type { Settings } from '../../shared/types';
import { trackEvent } from '../lib/analytics';
import { formatClock, phoneHref } from '../lib/format';
import { useNow, usePrefersReducedMotion } from '../lib/hooks';
import { Dialog } from './Dialog';

export function Footer({ settings }: { settings: Settings }) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const now = useNow(1000);
  const reduced = usePrefersReducedMotion();
  const clock = formatClock(settings.timezone, now);
  const year = new Date().getFullYear();

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <>
      <footer className="site-footer">
        <div className="site-footer__wordmark" aria-hidden="true">
          <div className="site-footer__wordmark-track">
            <span>ENOCK MIGNANWANDE</span>
            <span className="site-footer__wordmark-star">✦</span>
            <span>BIG 2027</span>
            <span className="site-footer__wordmark-star">✦</span>
            <span>ENOCK MIGNANWANDE</span>
            <span className="site-footer__wordmark-star">✦</span>
            <span>BIG 2027</span>
            <span className="site-footer__wordmark-star">✦</span>
          </div>
        </div>

        <div className="container site-footer__grid">
          <div className="site-footer__brand">
            <Link to="/" className="brand brand--footer" aria-label={`${settings.name} — Accueil`}>
              <span className="brand__mark">
                EMJ<sup>©</sup>
              </span>
              <span className="brand__name">
                Enock
                <br />
                Mignanwande
              </span>
            </Link>
            <p className="site-footer__role">
              {settings.role} — {settings.specialty}.
            </p>
            <p className="site-footer__status">
              <span className="status-dot" aria-hidden="true" />
              {settings.availability}
            </p>
          </div>

          <nav className="site-footer__col" aria-label="Explorer">
            <h3>Explorer</h3>
            <Link to="/#profil">Profil</Link>
            <Link to="/#expertise">Expertise</Link>
            <Link to="/#parcours">Parcours & formation</Link>
            <Link to="/#chantiers">Chantiers</Link>
            <Link to="/#big-2027">Big 2027</Link>
            <Link to="/#faq">Questions</Link>
            <Link to="/#contact">Contact</Link>
          </nav>

          <div className="site-footer__col">
            <h3>Informations</h3>
            <a href={settings.cvUrl} download onClick={() => trackEvent('cv_download', 'footer')}>
              Télécharger le CV
            </a>
            <button type="button" className="footer-link-btn" onClick={() => setPrivacyOpen(true)}>
              Confidentialité & données
            </button>
            <Link to="/admin">Espace admin</Link>
            <span className="site-footer__muted">Portfolio — Édition BIG 2027</span>
          </div>

          <div className="site-footer__col">
            <h3>Contact</h3>
            <a href={`mailto:${settings.email}`} onClick={() => trackEvent('email_click', 'footer')}>
              {settings.email}
            </a>
            <a href={phoneHref(settings.phone)} onClick={() => trackEvent('phone_click', 'footer')}>
              {settings.phone}
            </a>
            <span>{settings.location}</span>
            <span className="site-footer__clock">
              <span className="site-footer__clock-dot" aria-hidden="true" />
              {clock} à Cotonou
            </span>
          </div>
        </div>

        <div className="container site-footer__bottom">
          <span>
            © {year} {settings.name}. Tous droits réservés.
          </span>
          <span className="site-footer__credit">Conçu & développé avec exigence — Cotonou, Bénin</span>
          <button type="button" className="site-footer__top" onClick={backToTop}>
            Retour en haut
            <ArrowUp size={15} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      </footer>

      <Dialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} title="Confidentialité & données" eyebrow="Transparence" size="md">
        <div className="prose">
          <p>
            Ce portfolio mesure son audience avec une technologie maison, sans cookie publicitaire, sans réseau social intégré et sans
            revendeur de données.
          </p>
          <h3>Ce qui est mesuré</h3>
          <ul>
            <li>Un identifiant de visiteur aléatoire, conservé dans votre navigateur, pour reconnaître vos visites successives.</li>
            <li>Les pages consultées, la durée de visite, la source d’arrivée, le type d’appareil, le navigateur, la langue et le fuseau horaire.</li>
            <li>
              Une localisation approximative (ville / pays) déduite du fuseau horaire ou des en-têtes réseau de l’hébergeur. Votre adresse IP
              brute n’est pas enregistrée.
            </li>
          </ul>
          <h3>Ce qui n’est pas fait</h3>
          <ul>
            <li>Aucune donnée n’est revendue ni transmise à des tiers publicitaires.</li>
            <li>Si votre navigateur envoie le signal « Do Not Track », la mesure est désactivée.</li>
          </ul>
          <h3>Formulaire de contact</h3>
          <p>
            Les informations envoyées (nom, e-mail, entreprise éventuelle, sujet et message) servent uniquement à vous répondre. Elles sont
            conservées dans l’espace d’administration du portfolio et peuvent être supprimées sur simple demande à{' '}
            <a href={`mailto:${settings.email}`}>{settings.email}</a>.
          </p>
        </div>
      </Dialog>
    </>
  );
}