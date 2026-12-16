import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CustomCursor } from '../components/CustomCursor';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Marquee } from '../components/Marquee';
import { Preloader } from '../components/Preloader';
import { ScrollProgress } from '../components/ScrollProgress';
import { About } from '../components/sections/About';
import { Big2027 } from '../components/sections/Big2027';
import { Contact } from '../components/sections/Contact';
import { Faq } from '../components/sections/Faq';
import { Expertise } from '../components/sections/Expertise';
import { Hero } from '../components/sections/Hero';
import { Journey } from '../components/sections/Journey';
import { Work } from '../components/sections/Work';
import { trackRoute } from '../lib/analytics';
import { useRequiredContent } from '../lib/content';
import { pageTitleFor } from '../lib/format';

const MARQUEE_ITEMS = [
  'Développement Fullstack',
  'Programmation Web',
  'Intégration de l’IA',
  'Logiciel de bureau',
  'Applications mobiles',
  'Gestion de projet',
  'Cotonou · Bénin',
  'Cap 2027',
];

export function Home() {
  const { settings, experiences, projects, skills, educations } = useRequiredContent();
  const location = useLocation();
  const [ready, setReady] = useState(false);
  const onReveal = useCallback(() => setReady(true), []);

  useEffect(() => {
    const title = pageTitleFor(location.pathname, settings, projects);
    document.title = title;
    void trackRoute(location.pathname, title);
  }, [location.pathname, settings, projects]);

  useEffect(() => {
    const root = document.documentElement;
    if (!ready) root.classList.add('is-intro-locked');
    else root.classList.remove('is-intro-locked');
    return () => root.classList.remove('is-intro-locked');
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const hash = location.hash.replace('#', '');
    if (hash) {
      const timer = window.setTimeout(() => {
        document.getElementById(decodeURIComponent(hash))?.scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 90);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [ready, location.hash, location.key]);

  return (
    <div className={`home ${ready ? 'is-ready' : ''}`}>
      <Preloader onReveal={onReveal} />
      <ScrollProgress />
      <CustomCursor />
      <a href="#profil" className="skip-link">
        Aller au contenu
      </a>
      <Header settings={settings} />
      <main id="main">
        <Hero settings={settings} />
        <div className="home-marquee" aria-hidden="false">
          <Marquee items={MARQUEE_ITEMS} duration={38} />
        </div>
        <About settings={settings} />
        <Expertise skills={skills} />
        <Journey experiences={experiences} educations={educations} languages={settings.languages} />
        <Work projects={projects} />
        <Big2027 settings={settings} />
        <Faq content={{ settings, experiences, skills, educations }} />
        <Contact settings={settings} />
      </main>
      <Footer settings={settings} />
    </div>
  );
}