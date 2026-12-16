import type { ReactNode } from 'react';

interface SectionHeaderProps {
  index: string;
  label: string;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}

export function SectionHeader({ index, label, title, aside, className = '' }: SectionHeaderProps) {
  return (
    <header className={`section-head ${className}`.trim()}>
      <div className="section-head__meta">
        <span className="section-head__index">({index})</span>
        <span className="section-head__label">{label}</span>
        <span className="section-head__rule" aria-hidden="true" />
        {aside ? <span className="section-head__aside">{aside}</span> : null}
      </div>
      <h2 className="section-head__title">{title}</h2>
    </header>
  );
}