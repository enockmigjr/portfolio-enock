import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Project } from '../../../shared/types';
import { trackEvent } from '../../lib/analytics';
import { pad2, THEME_META } from '../../lib/format';
import { ProjectArtwork } from '../ProjectArtwork';
import { Reveal } from '../Reveal';
import { SectionHeader } from '../SectionHeader';

function ProjectCard({ project, index, total }: { project: Project; index: number; total: number }) {
  const theme = THEME_META[project.cover];
  const style = {
    '--theme-bg': theme.bg,
    '--theme-fg': theme.fg,
    '--theme-accent': theme.accent,
    '--theme-muted': theme.muted,
    '--i': Math.min(index, 5),
    zIndex: index + 1,
  } as CSSProperties;

  return (
    <article className="work-card" style={style}>
      <Link
        to={`/chantiers/${project.slug}`}
        className="work-card__link"
        aria-label={`Ouvrir le dossier : ${project.title}`}
        onClick={() => trackEvent('project_view', project.slug)}
      >
        <div className="work-card__content">
          <div className="work-card__top">
            <span className="work-card__index">
              Dossier {pad2(index + 1)} <span>/ {pad2(total)}</span>
            </span>
            <span className="work-card__meta">
              {project.category}
              {project.year ? ` · ${project.year}` : ''}
            </span>
          </div>

          <div className="work-card__body">
            <h3 className="work-card__title">{project.title}</h3>
            <p className="work-card__summary">{project.summary}</p>
            {project.tags.length > 0 ? (
              <div className="work-card__tags">
                {project.tags.slice(0, 4).map((tag) => (
                  <span className="work-card__tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="work-card__foot">
            <span className="work-card__client">{project.client || 'Projet personnel'}</span>
            <span className="work-card__cta">
              <span>Ouvrir le dossier</span>
              <span className="work-card__cta-icon" aria-hidden="true">
                <ArrowUpRight size={20} strokeWidth={2.2} />
              </span>
            </span>
          </div>
        </div>

        <div className="work-card__art">
          <ProjectArtwork project={project} index={index} />
        </div>
      </Link>
    </article>
  );
}

export function Work({ projects }: { projects: Project[] }) {
  return (
    <section id="chantiers" className="section section--dark work" aria-labelledby="work-title">
      <div className="container">
        <Reveal>
          <SectionHeader
            index="04"
            label="Chantiers"
            aside={`${pad2(projects.length)} dossiers — 2021 → 2027`}
            title={
              <span id="work-title">
                DES IDÉES AUX <em>produits.</em>
              </span>
            }
          />
        </Reveal>

        <Reveal className="work__intro" delay={80}>
          <p>
            Des missions réelles, racontées comme des dossiers : le contexte, l’approche et ce qui a été livré. Pas de promesses en l’air,
            juste du travail qui tourne.
          </p>
          <p className="work__hint">
            <span className="status-dot status-dot--acid" aria-hidden="true" /> Cliquez pour ouvrir un dossier
          </p>
        </Reveal>
      </div>

      <div className="container work__stack">
        {projects.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} total={projects.length} />
        ))}
      </div>

      {projects.length === 0 ? (
        <div className="container">
          <p className="empty-note">Les chantiers arrivent bientôt. En attendant, parlons de votre projet.</p>
        </div>
      ) : null}
    </section>
  );
}