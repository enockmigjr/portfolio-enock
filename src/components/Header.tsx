import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Settings } from '../../shared/types';
import { useLockBodyScroll, usePrefersReducedMotion, useScrollSpy } from '../lib/hooks';
import { Magnetic } from './Magnetic';

const NAV_ITEMS = [
  { id: 'profil', label: 'Profil', index: '01' },
  { id: 'expertise', label: 'Expertise', index: '02' },
  { id: 'parcours', label: 'Parcours', index: '03' },
  { id: 'chantiers', label: 'Chantiers', index: '04' },
  { id: 'big-2027', label: 'Big 2027', index: '05' },
  { id: 'faq', label: 'FAQ', index: '06' },
  { id: 'contact', label: 'Contact', index: '07' },
];

const SECTION_IDS = NAV_ITEMS.map((item) => item.id);

export function Header({ settings }: { settings: Settings }) {
  const location = useLocation();
  const reduced = usePrefersReducedMotion();
  const isHome = location.pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastScrollY = useRef(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const activeSection = useScrollSpy(SECTION_IDS, isHome && !menuOpen);

  useLockBodyScroll(menuOpen);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const previous = lastScrollY.current;
      setScrolled(y > 32);
      if (!menuOpen) {
        if (y > previous + 4 && y > 560) setHidden(true);
        else if (y < previous - 4 || y < 140) setHidden(false);
      } else {
        setHidden(false);
      }
      lastScrollY.current = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!menuOpen) return;
    const menu = menuRef.current;
    const focusTimer = window.setTimeout(() => {
      const firstLink = menu?.querySelector<HTMLElement>('a, button');
      firstLink?.focus({ preventScroll: true });
    }, 80);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        toggleRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== 'Tab' || !menu) return;
      const items = Array.from(menu.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === toggleRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        toggleRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timerOrZero(focusTimer));
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const scrollToTopOrHome = (event: MouseEvent<HTMLAnchorElement>) => {
    setMenuOpen(false);
    if (isHome) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      window.history.replaceState(null, '', '/');
    }
  };

  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    setMenuOpen(false);
    if (isHome) {
      event.preventDefault();
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        window.history.replaceState(null, '', id === 'profil' ? '/' : `/#${id}`);
      }
    }
  };

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${hidden ? 'is-hidden' : ''} ${menuOpen ? 'is-menu-open' : ''}`}>
        <div className="site-header__inner">
          <Link to="/" className="brand" aria-label={`${settings.name} — Accueil`} onClick={scrollToTopOrHome}>
            <span className="brand__mark">
              EMJ<sup>©</sup>
            </span>
            <span className="brand__name">
              Enock
              <br />
              Mignanwande
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Navigation principale">
            {NAV_ITEMS.map((item) => {
              const active = isHome && activeSection === item.id;
              return (
                <Link
                  key={item.id}
                  to={`/#${item.id}`}
                  className={`nav-link ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'location' : undefined}
                  onClick={(event) => handleNavClick(event, item.id)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="site-header__actions">
            <Magnetic className="site-header__cta-wrap">
              <Link to="/#contact" className="btn-pill btn-pill--acid site-header__cta" onClick={(event) => handleNavClick(event, 'contact')}>
                <span>Discutons</span>
                <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden="true" />
              </Link>
            </Magnetic>
            <button
              ref={toggleRef}
              type="button"
              className={`nav-toggle ${menuOpen ? 'is-open' : ''}`}
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((value) => !value)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div
        id="mobile-menu"
        ref={menuRef}
        className={`mobile-menu ${menuOpen ? 'is-open' : ''}`}
        aria-hidden={!menuOpen}
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navigation"
      >
        <div className="mobile-menu__bg" aria-hidden="true">
          <span>2027</span>
        </div>
        <nav className="mobile-menu__nav" aria-label="Navigation mobile">
          {NAV_ITEMS.map((item, index) => (
            <Link
              key={item.id}
              to={`/#${item.id}`}
              className={`mobile-menu__link ${isHome && activeSection === item.id ? 'is-active' : ''}`}
              style={{ transitionDelay: menuOpen ? `${120 + index * 55}ms` : '0ms' }}
              tabIndex={menuOpen ? 0 : -1}
              onClick={(event) => handleNavClick(event, item.id)}
            >
              <span className="mobile-menu__idx">{item.index}</span>
              <span className="mobile-menu__label">{item.label}</span>
              <ArrowUpRight className="mobile-menu__arrow" size={28} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <div className="mobile-menu__foot">
          <div>
            <p className="eyebrow">Parlons de votre projet</p>
            <a href={`mailto:${settings.email}`} className="mobile-menu__mail" tabIndex={menuOpen ? 0 : -1}>
              {settings.email}
            </a>
          </div>
          <div className="mobile-menu__meta">
            <span>{settings.location}</span>
            <span>{settings.availability}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function timerOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}