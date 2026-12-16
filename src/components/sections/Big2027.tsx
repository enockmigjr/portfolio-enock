import type { MouseEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Settings } from '../../../shared/types';
import { useNow, usePrefersReducedMotion } from '../../lib/hooks';
import { Asterisk } from '../Marquee';
import { Reveal } from '../Reveal';

export function Big2027({ settings }: { settings: Settings }) {
  const now = useNow(60000);
  const reduced = usePrefersReducedMotion();
  const year = Number(settings.bigYear) || 2027;
  const target = Date.parse(`${year}-01-01T00:00:00+01:00`);
  const chapterOpen = Number.isFinite(target) && now.getTime() >= target;

  const goToContact = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById('contact')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', '/#contact');
  };

  return (
    <section id="big-2027" className="section big" aria-labelledby="big-title">
      <div className="big__grid-bg" aria-hidden="true" />
      <div className="container big__inner">
        <Reveal className="big__top">
          <div className="section-head__meta big__meta">
            <span className="section-head__index">(05)</span>
            <span className="section-head__label">Cap {settings.bigYear}</span>
            <span className="section-head__rule" />
            <span className="section-head__aside">{settings.bigEyebrow}</span>
          </div>

          <div className={`big__status ${chapterOpen ? 'is-open' : ''}`}>
            <span className="big__status-pill">
              <span className="status-dot" aria-hidden="true" />
              {chapterOpen ? `Chapitre ${year} en cours` : `Cap ${year} en préparation`}
            </span>
            <span className="big__status-copy">
              {chapterOpen ? 'Le chapitre est ouvert. On construit la suite.' : 'Le prochain chapitre s’écrit déjà.'}
            </span>
            <Asterisk className="big__status-star" />
          </div>
        </Reveal>

        <Reveal className="big__display" delay={60}>
          <h2 className="big__word" id="big-title">
            <span className="big__big">BIG</span>
            <span className="big__year">{settings.bigYear}</span>
          </h2>
          <div className="big__sticker" aria-hidden="true">
            <Asterisk className="big__sticker-icon" />
            <span>On voit plus grand</span>
            <span className="big__sticker-dot">✦</span>
            <span>Depuis Cotonou</span>
            <Asterisk className="big__sticker-icon" />
          </div>
        </Reveal>

        <div className="big__content">
          <Reveal className="big__manifesto">
            <p>{settings.bigManifesto}</p>
            <a href="#contact" className="btn-pill btn-pill--ink" onClick={goToContact}>
              <span>Construire {settings.bigYear} avec moi</span>
              <ArrowUpRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </a>
          </Reveal>

          <div className="big__pillars">
            {settings.bigPillars.map((pillar, index) => (
              <Reveal key={`${pillar.title}-${index}`} className="big__pillar" delay={index * 90}>
                <span className="big__pillar-num">{String(index + 1).padStart(2, '0')}</span>
                <h3 className="big__pillar-title">{pillar.title}</h3>
                <p className="big__pillar-text">{pillar.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}