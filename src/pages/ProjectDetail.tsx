import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Download } from 'lucide-react';
import { CustomCursor } from '../components/CustomCursor';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Magnetic } from '../components/Magnetic';
import { ProjectArtwork } from '../components/ProjectArtwork';
import { Reveal } from '../components/Reveal';
import { ScrollProgress } from '../components/ScrollProgress';
import { trackEvent } from '../lib/analytics';
import { useRequiredContent } from '../lib/content';
import { pad2, pageTitleFor } from '../lib/format';
import { NotFound } from './NotFound';

export function ProjectDetail() {
  const { slug = '' } = useParams();
  const { settings, projects } = useRequiredContent();
  const index = projects.findIndex((item) => item.slug === slug);
  const project = index >= 0 ? projects[index] : null;

  useEffect(() => {
    const title = pageTitleFor(`/chantiers/${slug}`, settings, projects);
    document.title = title;
    window.scrollTo(0, 0);
    const description = document.querySelector('meta[name="description"]');
    if (project && description) description.setAttribute('content', project.summary);
    return () => {
      if (description) description.setAttribute('content', settings.seoDescription);
    };
  }, [slug, settings, projects, project]);

  if (!project) return <NotFound />;

  const total = projects.length;
  const next = projects[(index + 1) % total];
  const isVision = project.category.toLowerCase().includes('vision');

  return (
    <div className="case-page">
      <ScrollProgress />
      <CustomCursor />
      <Header settings={settings} />
      <main id="main" className="case">
        <div className="container">
          <nav className="case__crumbs" aria-label="Fil d’Ariane">
            <Link to="/" className="case__back">
              <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
              Accueil
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/#chantiers">Chantiers</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Dossier {pad2(index + 1)}</span>
          </nav>

          <header className="case__head">
            <div className="case__head-main">
              <p className="case__eyebrow">
                <span>Dossier {pad2(index + 1)}</span>
                <span className="case__dot" aria-hidden="true" />
                <span>{project.category}</span>
                {isVision ? <span className="case__flag">Vision · Cap 2027</span> : null}
              </p>
              <h1 className="case__title">{project.title}</h1>
              <p className="case__summary">{project.summary}</p>
            </div>

            <dl className="case__meta">
              <div>
                <dt>Client / terrain</dt>
                <dd>{project.client || 'Projet personnel'}</dd>
              </div>
              <div>
                <dt>Rôle</dt>
                <dd>{project.category}</dd>
              </div>
              <div>
                <dt>Période</dt>
                <dd>{project.year || '2027'}</dd>
              </div>
            </dl>
          </header>

          <Reveal className="case__art">
            <ProjectArtwork project={project} index={index} large />
          </Reveal>

          <div className="case__body">
            <Reveal className="case__block">
              <span className="case__block-label">(01) — Le contexte</span>
              <h2>Le point de départ.</h2>
              <p>{project.challenge}</p>
            </Reveal>

            <Reveal className="case__block" delay={80}>
              <span className="case__block-label">(02) — L’approche</span>
              <h2>
                La <em>méthode.</em>
              </h2>
              <p>{project.approach}</p>
            </Reveal>

            <Reveal className="case__block case__block--wide" delay={120}>
              <span className="case__block-label">(03) — Ce qui a été fait</span>
              <h2>
                Le <em>travail.</em>
              </h2>
              <ul className="case__list">
                {project.details.map((detail, detailIndex) => (
                  <li key={detail}>
                    <span className="case__list-num">{pad2(detailIndex + 1)}</span>
                    <span className="case__list-mark" aria-hidden="true">
                      <Check size={16} strokeWidth={2.6} />
                    </span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
              {project.tags.length > 0 ? (
                <div className="case__tags" aria-label="Mots-clés">
                  {project.tags.map((tag) => (
                    <span className="chip" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </Reveal>
          </div>

          <Reveal className="case__cta">
            <div>
              <p className="eyebrow">Et si on construisait la suite ?</p>
              <h2>
                Un projet en tête ? <em>Parlons-en.</em>
              </h2>
            </div>
            <div className="case__cta-actions">
              <Magnetic>
                <Link
                  to="/#contact"
                  className="btn-pill btn-pill--acid"
                  onClick={() => trackEvent('contact_click', `case:${project.slug}`)}
                >
                  <span>Démarrer la conversation</span>
                  <ArrowUpRight size={17} strokeWidth={2.4} aria-hidden="true" />
                </Link>
              </Magnetic>
              <a href={settings.cvUrl} download className="btn-pill btn-pill--ghost" onClick={() => trackEvent('cv_download', 'case')}>
                <span>Télécharger le CV</span>
                <Download size={17} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </div>
          </Reveal>

          {next && next.id !== project.id ? (
            <Link to={`/chantiers/${next.slug}`} className="case__next" onClick={() => window.scrollTo(0, 0)}>
              <span className="case__next-label">Dossier suivant — {pad2(projects.indexOf(next) + 1)}</span>
              <span className="case__next-title">{next.title}</span>
              <span className="case__next-arrow" aria-hidden="true">
                <ArrowRight size={26} strokeWidth={2} />
              </span>
            </Link>
          ) : (
            <Link to="/#chantiers" className="case__next">
              <span className="case__next-label">Retour aux chantiers</span>
              <span className="case__next-title">Tous les dossiers</span>
              <span className="case__next-arrow" aria-hidden="true">
                <ArrowRight size={26} strokeWidth={2} />
              </span>
            </Link>
          )}
        </div>
      </main>
      <Footer settings={settings} />
    </div>
  );
}