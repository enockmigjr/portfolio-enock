import { ArrowUpRight } from 'lucide-react';
import type { Skill } from '../../../shared/types';
import { pad2 } from '../../lib/format';
import { Asterisk } from '../Marquee';
import { Reveal } from '../Reveal';
import { SectionHeader } from '../SectionHeader';

export function Expertise({ skills }: { skills: Skill[] }) {
  return (
    <section id="expertise" className="section section--dark expertise" aria-labelledby="expertise-title">
      <div className="container">
        <Reveal>
          <SectionHeader
            index="02"
            label="Expertise"
            aside={`${pad2(skills.length)} terrains de jeu — une même exigence`}
            title={
              <span id="expertise-title">
                CE QUE JE <em>construis.</em>
              </span>
            }
          />
        </Reveal>

        <Reveal className="expertise__intro" delay={80}>
          <p>
            Du front au back, du navigateur au bureau, de l’idée à la mise en production : j’aime les produits complets, propres et utiles.
          </p>
          <p className="expertise__hint">
            <span className="status-dot status-dot--acid" aria-hidden="true" /> Survolez les cartes
          </p>
        </Reveal>

        <div className="expertise__grid">
          {skills.map((skill, index) => (
            <Reveal key={skill.id} className="expertise__cell" delay={(index % 3) * 90}>
              <article className="expertise-card">
                <div className="expertise-card__top">
                  <span className="expertise-card__num">{pad2(index + 1)}</span>
                  <span className="expertise-card__cat">{skill.category || 'Savoir-faire'}</span>
                  <Asterisk className="expertise-card__icon" />
                </div>
                <h3 className="expertise-card__title">{skill.name}</h3>
                <p className="expertise-card__desc">{skill.description}</p>
                <div className="expertise-card__foot">
                  <span>Savoir-faire {pad2(index + 1)}</span>
                  <span className="expertise-card__arrow" aria-hidden="true">
                    <ArrowUpRight size={18} strokeWidth={2.2} />
                  </span>
                </div>
              </article>
            </Reveal>
          ))}
          {skills.length === 0 ? (
            <p className="empty-note">Les compétences seront bientôt ajoutées depuis l’espace d’administration.</p>
          ) : null}
        </div>

        <Reveal className="expertise__note" delay={120}>
          <span className="eyebrow">Ma façon de travailler</span>
          <p>
            Comprendre vite. Construire bien. <em>Livrer pour de vrai.</em>
          </p>
        </Reveal>
      </div>
    </section>
  );
}