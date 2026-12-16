import { useRef, type MouseEvent } from 'react';
import { ArrowDown, ArrowUpRight, Download } from 'lucide-react';
import type { Settings } from '../../../shared/types';
import { trackEvent } from '../../lib/analytics';
import { usePrefersReducedMotion } from '../../lib/hooks';
import { Asterisk } from '../Marquee';
import { Magnetic } from '../Magnetic';
import { Reveal } from '../Reveal';
import { SectionHeader } from '../SectionHeader';

const BAR_WIDTHS = [3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 3, 1, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1];

function IdCard({ settings }: { settings: Settings }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  const handleMove = (event: MouseEvent<HTMLDivElement>) => {
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rotateX = (0.5 - py) * 10;
    const rotateY = (px - 0.5) * 12;
    card.style.transform = `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    card.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  };

  const handleLeave = () => {
    const card = cardRef.current;
    if (!card) return;
    card.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg)';
  };

  return (
    <div className="id-card-wrap">
      <Asterisk className="id-card-wrap__asterisk" />
      <div className="id-card" ref={cardRef} onMouseMove={handleMove} onMouseLeave={handleLeave}>
        <div className="id-card__glare" aria-hidden="true" />
        <div className="id-card__top">
          <span>EMJ© — Portfolio 2027</span>
          <span>01 / Profil</span>
        </div>
        <div className="id-card__sun" aria-hidden="true" />
        <div className="id-card__grid" aria-hidden="true" />
        <span className="id-card__initial" aria-hidden="true">
          E.
        </span>
        <span className="id-card__vertical" aria-hidden="true">
          MIGNANWANDE
        </span>
        <div className="id-card__badge" aria-hidden="true">
          <span>Cap</span>
          <strong>2027</strong>
        </div>
        <div className="id-card__bottom">
          <div>
            <p className="id-card__name">{settings.name}</p>
            <p className="id-card__role">{settings.role}</p>
          </div>
          <div className="id-card__coords">
            <span>6.3703° N</span>
            <span>2.3912° E</span>
          </div>
        </div>
        <div className="id-card__bars" aria-hidden="true">
          {BAR_WIDTHS.map((width, index) => (
            <i key={index} style={{ flexGrow: width }} />
          ))}
        </div>
      </div>
      <div className="id-card__caption">
        <span>
          <span className="status-dot" aria-hidden="true" /> {settings.availability}
        </span>
        <span>{settings.location}</span>
      </div>
    </div>
  );
}

export function About({ settings }: { settings: Settings }) {
  const reduced = usePrefersReducedMotion();
  const segments = settings.aboutTitle.split('.');
  const firstSentence = segments[0]?.trim() || settings.aboutTitle;
  const secondSentence = segments.slice(1).join('.').trim();

  const goToJourney = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById('parcours')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', '/#parcours');
  };

  return (
    <section id="profil" className="section about" aria-labelledby="about-title">
      <div className="container">
        <Reveal>
          <SectionHeader
            index="01"
            label="Profil"
            aside="Cotonou, Bénin — 6.3703° N / 2.3912° E"
            title={
              <span id="about-title">
                {firstSentence}
                {secondSentence ? (
                  <>
                    . <em>{secondSentence}.</em>
                  </>
                ) : null}
              </span>
            }
          />
        </Reveal>

        <div className="about__grid">
          <Reveal className="about__copy">
            <p className="about__lead">{settings.bio}</p>
            <p className="about__extra">{settings.aboutExtra}</p>

            <dl className="about__facts">
              <div>
                <dt>Poste</dt>
                <dd>{settings.role}</dd>
              </div>
              <div>
                <dt>Spécialité</dt>
                <dd>{settings.specialty}</dd>
              </div>
              <div>
                <dt>Langues</dt>
                <dd>{settings.languages || 'Français'}</dd>
              </div>
              <div>
                <dt>Localisation</dt>
                <dd>{settings.location}</dd>
              </div>
            </dl>

            <div className="about__actions">
              <Magnetic>
                <a
                  className="btn-pill btn-pill--ink"
                  href={settings.cvUrl}
                  download
                  onClick={() => trackEvent('cv_download', 'about')}
                >
                  <span>Télécharger le CV</span>
                  <Download size={17} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </Magnetic>
              <a href="#parcours" className="link-arrow" onClick={goToJourney}>
                Explorer le parcours
                <ArrowDown size={17} strokeWidth={2.2} aria-hidden="true" />
              </a>
              <a href="#contact" className="link-arrow" onClick={(event) => { event.preventDefault(); document.getElementById('contact')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); window.history.replaceState(null, '', '/#contact'); }}>
                Me contacter
                <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </div>
          </Reveal>

          <Reveal className="about__visual" delay={140}>
            <IdCard settings={settings} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}