import type { CSSProperties, MouseEvent } from 'react';
import { ArrowDown, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { Settings } from '../../../shared/types';
import { trackEvent } from '../../lib/analytics';
import { usePrefersReducedMotion } from '../../lib/hooks';
import { HeroCanvas } from '../HeroCanvas';
import { Magnetic } from '../Magnetic';

export function Hero({ settings }: { settings: Settings }) {
  const reduced = usePrefersReducedMotion();

  const goTo = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', id === 'profil' ? '/' : `/#${id}`);
  };

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero__bg" aria-hidden="true">
        <HeroCanvas />
        <div className="hero__vignette" />
      </div>
      <div className="hero__ghost" aria-hidden="true">
        2027
      </div>

      <div className="container hero__inner">
        <div className="hero__top hero-fade" style={{ '--d': '120ms' } as CSSProperties}>
          <p className="hero__kicker">
            <span className="status-dot" aria-hidden="true" />
            {settings.heroKicker}
          </p>
          <p className="hero__edition">Portfolio — Édition 2027</p>
        </div>

        <div className="hero__main">
          <h1 className="hero__title" id="hero-title">
            <span className="hero__line">
              <span className="hero__line-inner" style={{ '--d': '120ms' } as CSSProperties}>
                {settings.heroLine1}
              </span>
            </span>
            <span className="hero__line hero__line--offset">
              <span className="hero__line-inner" style={{ '--d': '220ms' } as CSSProperties}>
                {settings.heroLine2}
              </span>
            </span>
            <span className="hero__line hero__line--italic">
              <span className="hero__line-inner" style={{ '--d': '330ms' } as CSSProperties}>
                <em>{settings.heroLineItalic}</em>
              </span>
            </span>
          </h1>

          <aside className="hero__aside">
            <div className="hero__badge" aria-hidden="true">
              <svg className="hero__badge-ring" viewBox="0 0 160 160">
                <defs>
                  <path id="badge-circle" d="M80,80 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0" />
                </defs>
                <text>
                  <textPath href="#badge-circle" startOffset="0%">
                    BIG 2027 • CAP SUR LE PROCHAIN NIVEAU •
                  </textPath>
                </text>
              </svg>
              <span className="hero__badge-core">
                <ArrowDownRight size={28} strokeWidth={2.2} />
              </span>
            </div>

            <p className="hero__desc hero-fade" style={{ '--d': '480ms' } as CSSProperties}>
              {settings.heroDescription}
            </p>

            <div className="hero__actions hero-fade" style={{ '--d': '580ms' } as CSSProperties}>
              <Magnetic>
                <a href="#chantiers" className="btn-pill btn-pill--acid" onClick={goTo('chantiers')}>
                  <span>Voir les chantiers</span>
                  <ArrowUpRight size={17} strokeWidth={2.4} aria-hidden="true" />
                </a>
              </Magnetic>
              <Magnetic>
                <a href="#contact" className="btn-pill btn-pill--ghost" onClick={(event) => { trackEvent('contact_click', 'hero'); goTo('contact')(event); }}>
                  <span>Démarrer un projet</span>
                  <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </Magnetic>
            </div>
          </aside>
        </div>

        <div className="hero__foot hero-fade" style={{ '--d': '680ms' } as CSSProperties}>
          <dl className="hero__stats">
            <div className="hero__stat">
              <dt className="hero__stat-label">Expérience</dt>
              <dd className="hero__stat-value">
                4<sup>+</sup> <span>ans</span>
              </dd>
            </div>
            <div className="hero__stat">
              <dt className="hero__stat-label">Terrains de jeu</dt>
              <dd className="hero__stat-value">
                Web · Bureau <span>· Mobile</span>
              </dd>
            </div>
            <div className="hero__stat">
              <dt className="hero__stat-label">Cap</dt>
              <dd className="hero__stat-value">BIG 2027</dd>
            </div>
          </dl>

          <a href="#profil" className="hero__scroll" onClick={goTo('profil')}>
            <span className="hero__scroll-track" aria-hidden="true">
              <span className="hero__scroll-dot" />
            </span>
            <span>Faire défiler</span>
            <ArrowDown size={14} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}