import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Briefcase, GraduationCap, Layers, Sparkles, UserRound } from 'lucide-react';
import type { ContentPayload, Education, Experience, Project, Skill, Settings } from '../../../shared/types';
import { adminApi, errorMessage } from '../adminApi';
import { ErrorPanel, PageHeader, Spinner } from '../ui';
import { EducationsPanel } from './content/EducationsPanel';
import { ExperiencesPanel } from './content/ExperiencesPanel';
import { ProfilePanel } from './content/ProfilePanel';
import { ProjectsPanel } from './content/ProjectsPanel';
import { SkillsPanel } from './content/SkillsPanel';

type TabKey = 'profile' | 'experiences' | 'projects' | 'skills' | 'educations';

const TAB_KEYS: TabKey[] = ['profile', 'experiences', 'projects', 'skills', 'educations'];

interface TabDef {
  key: TabKey;
  label: string;
  shortLabel: string;
  icon: typeof UserRound;
}

const TABS: TabDef[] = [
  { key: 'profile', label: 'Profil & 2027', shortLabel: 'Profil', icon: UserRound },
  { key: 'experiences', label: 'Expériences', shortLabel: 'Expériences', icon: Briefcase },
  { key: 'projects', label: 'Chantiers', shortLabel: 'Chantiers', icon: Layers },
  { key: 'skills', label: 'Compétences', shortLabel: 'Compétences', icon: Sparkles },
  { key: 'educations', label: 'Formation', shortLabel: 'Formation', icon: GraduationCap },
];

export function Content() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<ContentPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const rawTab = searchParams.get('tab') as TabKey | null;
  const tab: TabKey = rawTab && TAB_KEYS.includes(rawTab) ? rawTab : 'profile';

  const setTab = (next: TabKey) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === 'profile') params.delete('tab');
        else params.set('tab', next);
        return params;
      },
      { replace: true }
    );
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    adminApi<ContentPayload>('/content')
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, 'Impossible de charger les contenus du portfolio.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retry = useCallback(() => setReloadKey((value) => value + 1), []);

  const handleSettingsSaved = useCallback((settings: Settings) => {
    setData((previous) => (previous ? { ...previous, settings } : previous));
  }, []);
  const handleExperiences = useCallback((experiences: Experience[]) => {
    setData((previous) => (previous ? { ...previous, experiences } : previous));
  }, []);
  const handleProjects = useCallback((projects: Project[]) => {
    setData((previous) => (previous ? { ...previous, projects } : previous));
  }, []);
  const handleSkills = useCallback((skills: Skill[]) => {
    setData((previous) => (previous ? { ...previous, skills } : previous));
  }, []);
  const handleEducations = useCallback((educations: Education[]) => {
    setData((previous) => (previous ? { ...previous, educations } : previous));
  }, []);

  const counts: Record<TabKey, number | null> = {
    profile: null,
    experiences: data?.experiences.length ?? null,
    projects: data?.projects.length ?? null,
    skills: data?.skills.length ?? null,
    educations: data?.educations.length ?? null,
  };

  return (
    <div className="adm-page">
      <nav className="adm-card adm-content-tabs" aria-label="Sections de contenu">
        {TABS.map((item) => {
          const Icon = item.icon;
          const count = counts[item.key];
          return (
            <button
              key={item.key}
              type="button"
              className={`adm-content-tab ${tab === item.key ? 'is-active' : ''}`}
              aria-current={tab === item.key ? 'page' : undefined}
              onClick={() => setTab(item.key)}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="adm-content-tab__label">{item.label}</span>
              <span className="adm-content-tab__short">{item.shortLabel}</span>
              {count !== null ? <b>{count}</b> : null}
            </button>
          );
        })}
      </nav>

      {loading && !data ? (
        <div className="adm-card adm-card--pad">
          <Spinner label="Chargement des contenus du portfolio…" />
        </div>
      ) : error && !data ? (
        <div className="adm-card adm-card--pad">
          <ErrorPanel message={error} onRetry={retry} />
        </div>
      ) : data ? (
        <>
          {error ? (
            <div className="adm-inline-error" role="alert">
              <span>{error}</span>
              <button type="button" className="adm-link-btn" onClick={retry}>
                Réessayer
              </button>
            </div>
          ) : null}
          {tab === 'profile' ? (
            <>
              <PageHeader
                eyebrow="Contenus"
                title="Profil & chapitre 2027"
                description="Le récit du portfolio : identité, page d’accueil, biographie, manifeste BIG 2027, contact et référencement naturel."
              />
              <ProfilePanel settings={data.settings} onSaved={handleSettingsSaved} />
            </>
          ) : tab === 'experiences' ? (
            <ExperiencesPanel experiences={data.experiences} onChange={handleExperiences} />
          ) : tab === 'projects' ? (
            <ProjectsPanel projects={data.projects} onChange={handleProjects} />
          ) : tab === 'skills' ? (
            <SkillsPanel skills={data.skills} onChange={handleSkills} />
          ) : (
            <EducationsPanel educations={data.educations} onChange={handleEducations} />
          )}
        </>
      ) : null}
    </div>
  );
}