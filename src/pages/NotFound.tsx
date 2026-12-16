import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { CustomCursor } from '../components/CustomCursor';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Magnetic } from '../components/Magnetic';
import { useRequiredContent } from '../lib/content';

export function NotFound() {
  const { settings } = useRequiredContent();

  useEffect(() => {
    document.title = `Page introuvable — ${settings.name}`;
    window.scrollTo(0, 0);
  }, [settings.name]);

  return (
    <div className="notfound-page">
      <CustomCursor />
      <Header settings={settings} />
      <main id="main" className="notfound">
        <div className="notfound__bg" aria-hidden="true">
          404
        </div>
        <div className="container notfound__inner">
          <p className="eyebrow">(Erreur 404) — Hors des sentiers battus</p>
          <h1 className="notfound__title">
            Cette page a pris <em>un autre chemin.</em>
          </h1>
          <p className="notfound__text">
            Le lien est peut-être ancien, ou la page a changé de nom. Pas de panique : le portfolio, lui, est juste à côté.
          </p>
          <div className="notfound__actions">
            <Magnetic>
              <Link to="/" className="btn-pill btn-pill--acid">
                <span>Retour à l’accueil</span>
                <ArrowLeft size={17} strokeWidth={2.3} aria-hidden="true" />
              </Link>
            </Magnetic>
            <Link to="/#chantiers" className="link-arrow">
              Voir les chantiers
              <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
      <Footer settings={settings} />
    </div>
  );
}