import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../lib/hooks';

interface PreloaderProps {
  onReveal: () => void;
}

export function Preloader({ onReveal }: PreloaderProps) {
  const reduced = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const onRevealRef = useRef(onReveal);

  useEffect(() => {
    onRevealRef.current = onReveal;
  }, [onReveal]);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem('emj_intro_seen') === '1';
    } catch {
      seen = false;
    }

    if (reduced || seen) {
      onRevealRef.current();
      setHidden(true);
      return;
    }

    try {
      window.sessionStorage.setItem('emj_intro_seen', '1');
    } catch {
      // Stockage de session indisponible : le préchargement se joue simplement à chaque fois.
    }

    const duration = 1350;
    const start = performance.now();
    let raf = 0;
    const timers: number[] = [];

    const tick = (now: number) => {
      const ratio = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        setProgress(100);
        setExiting(true);
        onRevealRef.current();
        timers.push(window.setTimeout(() => setHidden(true), 1500));
      }
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [reduced]);

  if (hidden) return null;

  return (
    <div className={`preloader ${exiting ? 'is-exiting' : ''}`} role="status" aria-live="polite" aria-label="Chargement du portfolio">
      <div className="preloader__ambient" aria-hidden="true" />
      <div className="preloader__top">
        <span className="preloader__brand">EMJ©</span>
        <span className="preloader__tag">Portfolio — Édition BIG 2027</span>
      </div>
      <div className="preloader__center" aria-hidden="true">
        <span className="preloader__name">ENOCK</span>
        <span className="preloader__serif">Mignanwande</span>
      </div>
      <div className="preloader__bottom">
        <span className="preloader__loading">Chargement de l’expérience</span>
        <span className="preloader__count">{String(progress).padStart(3, '0')}</span>
      </div>
      <div className="preloader__bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }} />
      </div>
    </div>
  );
}