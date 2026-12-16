import type { ContentPayload } from './types';

export interface FaqItem {
  question: string;
  answer: string;
}

export type FaqContent = Pick<ContentPayload, 'settings' | 'experiences' | 'skills' | 'educations'>;

function sentence(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function buildFaq(content: FaqContent): FaqItem[] {
  const { settings, experiences, skills, educations } = content;
  const location = settings.location.trim() || 'Cotonou, Bénin';
  const role = settings.role.trim().toLowerCase() || 'développeur web et bureau';
  const items: FaqItem[] = [];

  const specialty = settings.specialty.trim();
  const hero = sentence(settings.heroDescription);
  items.push({
    question: `Qui est ${settings.name} ?`,
    answer: `${settings.name} est ${role} basé à ${location}.${specialty ? ` Sa spécialité : ${specialty}.` : ''}${hero ? ` ${hero}` : ''}`,
  });

  if (skills.length > 0) {
    const names = skills.map((skill) => skill.name).join(', ');
    items.push({
      question: 'Quelles sont ses compétences principales ?',
      answer: `Ses compétences principales : ${names}. Il conçoit des applications web, des logiciels de bureau et, selon les besoins, des applications mobiles et des fonctionnalités intégrant l’intelligence artificielle.`,
    });
  }

  if (experiences.length > 0 || educations.length > 0) {
    const parts: string[] = [];
    if (experiences.length > 0) {
      const journey = experiences
        .map((experience) => {
          const employer = experience.company.trim();
          const where = !employer || /^indépendant/i.test(employer) ? 'en indépendant' : `chez ${employer}`;
          return `${experience.role} ${where} (${experience.period})`;
        })
        .join(' ; ');
      parts.push(`Son parcours professionnel : ${journey}`);
    }
    if (educations.length > 0) {
      const studies = educations.map((education) => `${education.degree} — ${education.school} (${education.period})`).join(' ; ');
      parts.push(`Sa formation : ${studies}`);
    }
    items.push({
      question: 'Quel est son parcours professionnel et sa formation ?',
      answer: `${parts.join('. ')}.`,
    });
  }

  if (settings.availability.trim()) {
    items.push({
      question: 'Où est-il basé et est-il disponible ?',
      answer: `${settings.name} est basé à ${location} (fuseau ${settings.timezone}). Disponibilité affichée : ${settings.availability.trim()}. Pour échanger sur un projet : le formulaire de contact du portfolio, l’e-mail ${settings.email} ou le téléphone ${settings.phone}.`,
    });
  }

  items.push({
    question: `Comment contacter ${settings.name} ?`,
    answer: `Par e-mail à ${settings.email}, par téléphone au ${settings.phone}, ou via le formulaire de contact du portfolio. Il est basé à ${location}.`,
  });

  const pillars = settings.bigPillars.map((pillar) => pillar.title).filter(Boolean);
  items.push({
    question: `Qu’est-ce que BIG ${settings.bigYear} ?`,
    answer: `BIG ${settings.bigYear} est le chapitre éditorial du portfolio et une feuille de route qualitative${pillars.length > 0 ? `, structurée autour de ${pillars.length} piliers : ${pillars.join(', ')}` : ''}. ${sentence(settings.bigManifesto)}`,
  });

  return items;
}