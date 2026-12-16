import type { CSSProperties } from 'react';
import type { CoverTheme, Project } from '../../shared/types';
import { pad2, THEME_META } from '../lib/format';
import { Asterisk } from './Marquee';

const SERIF_WORD: Record<CoverTheme, string> = {
  acid: 'utile.',
  flame: 'fluide.',
  bone: 'sur mesure.',
  cobalt: 'cap 2027.',
  ink: 'next level.',
};

interface ProjectArtworkProps {
  project: Project;
  index: number;
  large?: boolean;
  className?: string;
}

export function ProjectArtwork({ project, index, large = false, className = '' }: ProjectArtworkProps) {
  const meta = THEME_META[project.cover];
  const number = pad2(index + 1);
  const style = {
    '--art-bg': meta.bg,
    '--art-fg': meta.fg,
    '--art-accent': meta.accent,
    '--art-muted': meta.muted,
  } as CSSProperties;

  return (
    <div
      className={`artwork artwork--${project.cover} ${large ? 'artwork--large' : ''} ${className}`.trim()}
      style={style}
      aria-hidden="true"
    >
      <div className="artwork__grid" />
      <div className="artwork__rings">
        <svg viewBox="0 0 240 240" fill="none">
          <circle cx="120" cy="120" r="104" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="120" cy="120" r="76" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 7" />
          <ellipse cx="120" cy="120" rx="116" ry="44" stroke="currentColor" strokeWidth="1.2" transform="rotate(-28 120 120)" />
          <circle cx="120" cy="120" r="8" fill="currentColor" />
        </svg>
      </div>
      <span className="artwork__meta">
        <span>Dossier {number}</span>
        <span>{project.year || '2027'}</span>
      </span>
      <span className="artwork__ghost">{number}</span>
      <span className="artwork__number">{number}</span>
      <span className="artwork__serif">{SERIF_WORD[project.cover]}</span>
      <span className="artwork__asterisk">
        <Asterisk />
      </span>
      <span className="artwork__stamp">
        EMJ<sup>©</sup>
      </span>
      <div className="artwork__foot">
        <span>{project.category || 'Chantier'}</span>
        <span>{large ? 'Étude de cas' : 'Portfolio 2027'}</span>
      </div>
    </div>
  );
}