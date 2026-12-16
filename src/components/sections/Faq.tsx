import { Plus } from 'lucide-react';
import { buildFaq, type FaqContent } from '../../../shared/faq';
import { Reveal } from '../Reveal';

export function Faq({ content }: { content: FaqContent }) {
  const items = buildFaq(content);

  return (
    <section id="faq" className="section faq" aria-labelledby="faq-title">
      <div className="container">
        <Reveal className="faq__head">
          <div className="section-head__meta faq__meta">
            <span className="section-head__index">(06)</span>
            <span className="section-head__label">Questions</span>
            <span className="section-head__rule" />
            <span className="section-head__aside">Réponses directes</span>
          </div>
          <div className="faq__intro">
            <h2 className="faq__title" id="faq-title">
              Les réponses, <em>sans détour.</em>
            </h2>
            <p className="faq__lede">
              Qui est Enock, ce qu’il fait, comment il travaille et comment le joindre : l’essentiel en quelques questions.
            </p>
          </div>
        </Reveal>

        <div className="faq__list">
          {items.map((item, index) => (
            <Reveal key={item.question} delay={index * 55}>
              <details className="faq__item" open={index === 0}>
                <summary className="faq__question">
                  <span className="faq__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="faq__q-text">{item.question}</span>
                  <span className="faq__icon" aria-hidden="true">
                    <Plus size={18} strokeWidth={2.2} />
                  </span>
                </summary>
                <div className="faq__answer">
                  <p>{item.answer}</p>
                </div>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}