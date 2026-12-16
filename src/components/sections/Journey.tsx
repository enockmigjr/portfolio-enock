import { useState } from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import type { Education, Experience } from '../../../shared/types';
import { pad2 } from '../../lib/format';
import { Reveal } from '../Reveal';
import { SectionHeader } from '../SectionHeader';

interface JourneyProps {
  experiences: Experience[];
  educations: Education[];
  languages: string;
}

export function Journey({ experiences, educations, languages }: JourneyProps) {
  const [openId, setOpenId] = useState<number | null>(experiences[0]?.id ?? null);

  return (
    <section id="parcours" className="section journey" aria-labelledby="journey-title">
      <div className="container">
        <Reveal>
          <SectionHeader
            index="03"
            label="Parcours"
            aside="Novembre 2021 — Aujourd’hui"
            title={
              <span id="journey-title">
                4+ ANS À <em>construire.</em>
              </span>
            }
          />
        </Reveal>

        <div className="journey__layout">
          <Reveal className="journey__intro">
            <p>
              Du freelance à Cotonou aux équipes produit, chaque étape a ajouté une brique : le sens du détail, la performance, la rigueur et
              l’envie de livrer des produits qui tiennent.
            </p>
            <div className="journey__mark" aria-hidden="true">
              <span>2021</span>
              <span className="journey__mark-line" />
              <span>2027</span>
            </div>
          </Reveal>

          <div className="journey__list">
            {experiences.map((experience, index) => {
              const open = openId === experience.id;
              const triggerId = `exp-trigger-${experience.id}`;
              const panelId = `exp-panel-${experience.id}`;
              return (
                <Reveal key={experience.id} delay={index * 70}>
                  <article className={`exp ${open ? 'is-open' : ''}`}>
                    <h3 className="exp__heading">
                      <button
                        type="button"
                        id={triggerId}
                        className="exp__trigger"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenId(open ? null : experience.id)}
                      >
                        <span className="exp__num">{pad2(index + 1)}</span>
                        <span className="exp__period">{experience.period}</span>
                        <span className="exp__main">
                          <span className="exp__role">{experience.role}</span>
                          <span className="exp__company">
                            <span className="exp__at">@</span> {experience.company}
                            {experience.current ? <span className="exp__now">En cours</span> : null}
                          </span>
                        </span>
                        <span className="exp__tags" aria-hidden={experience.tags.length === 0}>
                          {experience.tags.slice(0, 3).map((tag) => (
                            <span className="chip" key={tag}>
                              {tag}
                            </span>
                          ))}
                        </span>
                        <span className="exp__toggle" aria-hidden="true">
                          <Plus size={22} strokeWidth={2} />
                        </span>
                      </button>
                    </h3>
                    <div className="exp__panel" id={panelId} role="region" aria-labelledby={triggerId} aria-hidden={!open}>
                      <div className="exp__panel-inner">
                        {experience.summary ? <p className="exp__summary">{experience.summary}</p> : null}
                        <ul className="exp__bullets">
                          {experience.bullets.map((bullet) => (
                            <li key={bullet}>
                              <span className="exp__bullet-mark" aria-hidden="true">
                                ✦
                              </span>
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                        {experience.location ? <p className="exp__location">{experience.location}</p> : null}
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
            {experiences.length === 0 ? <p className="empty-note">Les expériences seront bientôt ajoutées.</p> : null}
          </div>
        </div>

        <div className="education">
          <Reveal className="education__head">
            <span className="eyebrow">(Formation & langues)</span>
            <h3>
              Les <em>fondations.</em>
            </h3>
            <p>Un socle en génie logiciel, complété par la pratique du terrain et une langue de travail : {languages || 'Français'}.</p>
          </Reveal>

          <div className="education__cards">
            {educations.map((education, index) => (
              <Reveal key={education.id} className="edu-card" delay={index * 90}>
                <div className="edu-card__top">
                  <span className="edu-card__num">{pad2(index + 1)}</span>
                  <GraduationCap size={22} strokeWidth={1.8} aria-hidden="true" />
                </div>
                <p className="edu-card__period">{education.period}</p>
                <h2 className="edu-card__degree">{education.degree}</h2>
                <p className="edu-card__school">
                  {education.school}
                  {education.location ? <span> — {education.location}</span> : null}
                </p>
                {education.description ? <p className="edu-card__desc">{education.description}</p> : null}
              </Reveal>
            ))}
            <Reveal className="edu-card edu-card--langs" delay={educations.length * 90}>
              <div className="edu-card__top">
                <span className="edu-card__num">{pad2(educations.length + 1)}</span>
                <span className="eyebrow">Langues</span>
              </div>
              <p className="edu-card__period">Communication</p>
              <p className="edu-card__lang">{languages || 'Français'}</p>
              <p className="edu-card__school">Langue de travail</p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}