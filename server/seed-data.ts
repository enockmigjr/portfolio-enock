import type { Settings } from '../shared/types';

export const DEFAULT_SETTINGS: Settings = {
  name: 'Enock J. Mignanwande',
  shortName: 'Enock',
  initials: 'EMJ',
  role: 'Développeur Web et Bureau',
  specialty: 'Développement Fullstack & Intégration IA',
  email: 'mignanwandeenockjunior@gmail.com',
  phone: '+229 01 67 39 12 24',
  location: 'Cotonou, Bénin',
  timezone: 'Africa/Porto-Novo',
  availability: 'Disponible pour de nouveaux défis',
  languages: 'Français',
  cvUrl: '/cv/CV_Enock_Mignanwande.pdf',
  heroKicker: 'Enock J. Mignanwande — Développeur Fullstack & IA',
  heroLine1: 'JE CONSTRUIS',
  heroLine2: 'DES PRODUITS',
  heroLineItalic: 'qui comptent.',
  heroDescription:
    "Plus de 4 ans à transformer des idées en applications web, logiciels de bureau et fonctionnalités augmentées par l’IA. Basé à Cotonou, je code pour que le digital fasse vraiment la différence.",
  aboutTitle: "Le code comme matière. L’impact comme boussole.",
  bio: "Je suis un développeur fullstack passionné avec plus de 4 ans d'expérience dans la création de solutions digitales qui font la différence. Je crée des applications web, des logiciels de bureau et, à l'occasion, des applications mobiles.",
  aboutExtra:
    "De la première idée à la mise en production, j’aime comprendre le besoin, construire la bonne solution et la rendre simple à utiliser. Web, bureau, mobile ou IA : le support change, l’exigence reste la même.",
  bigYear: '2027',
  bigEyebrow: 'Le prochain chapitre',
  bigManifesto:
    "2027, c’est le cap que je me fixe pour voir plus grand : construire des produits plus ambitieux, mettre l’IA au service de l’utile et porter, depuis Cotonou, une exigence de niveau international.",
  bigPillars: [
    {
      title: 'Voir plus grand',
      text: "Passer d’une logique de mission à une logique de produit : concevoir des expériences qui durent et qui marquent.",
    },
    {
      title: 'IA utile',
      text: "Intégrer l’intelligence artificielle là où elle apporte une vraie valeur, sans gadget ni complexité inutile.",
    },
    {
      title: 'Rayonner depuis Cotonou',
      text: "Prouver qu’on peut construire ici des produits digitaux de standing mondial.",
    },
    {
      title: 'Impact mesurable',
      text: "Mesurer ce qui compte : des résultats concrets, utiles et durables pour les équipes et les utilisateurs.",
    },
  ],
  contactTitle: 'UN PROJET ?',
  contactItalic: 'On en parle.',
  contactText:
    "Un site, une application, un logiciel de bureau, une brique d’IA ou un projet encore flou ? Écrivez-moi : je reviens vers vous rapidement.",
  seoTitle: 'Enock J. Mignanwande — Développeur Fullstack & IA à Cotonou | BIG 2027',
  seoDescription:
    "Portfolio d'Enock J. Mignanwande, développeur fullstack à Cotonou : applications web, logiciels de bureau, mobile et intégration de l'IA. Plus de 4 ans d'expérience. Cap 2027.",
};

export const SEED_EXPERIENCES = [
  {
    role: 'Développeur Fullstack',
    company: 'Kamgoko',
    period: 'Mai 2026 — Présent',
    location: '',
    summary: "Développement de fonctionnalités front-end et back-end, avec une forte composante d'intelligence artificielle.",
    bullets: [
      "Développement de fonctionnalités front-end et back-end sur les applications de l'entreprise.",
      "Conception et intégration de fonctionnalités basées sur l'intelligence artificielle.",
      "Intégration d'API, tests et mise en production des nouvelles fonctionnalités.",
    ],
    tags: ['Fullstack', 'IA', 'API', 'Production'],
    current: 1,
    sortOrder: 1,
  },
  {
    role: 'Développeur Front-End',
    company: 'Intside',
    period: 'Juin 2024 — Novembre 2025',
    location: '',
    summary: "Conception d'interfaces produit performantes, en lien étroit avec les équipes design et produit.",
    bullets: [
      "Participation à la conception et à l'implémentation de fonctionnalités selon les besoins clients.",
      "Collaboration avec les équipes design et produit pour améliorer l'interface et l'expérience utilisateur.",
      "Optimisation des performances des applications et mise en œuvre des bonnes pratiques de développement.",
      "Développement d'interfaces web dynamiques et de composants réutilisables, faciles à maintenir.",
      "Intégration d'API RESTful pour assurer la communication entre le front-end et le back-end.",
    ],
    tags: ['Front-end', 'UX', 'Performance', 'API RESTful'],
    current: 0,
    sortOrder: 2,
  },
  {
    role: 'Développeur Freelance',
    company: 'Indépendant',
    period: 'Novembre 2021 — Mai 2024',
    location: 'Cotonou, Bénin',
    summary: 'Applications web sur mesure pour des clients de la région de Cotonou, de la planification à la maintenance.',
    bullets: [
      "Développement personnalisé d'applications web pour divers clients dans la région de Cotonou.",
      'Gestion complète de projets freelance, incluant la planification, le développement, les tests et la maintenance.',
      "Optimisation des performances et amélioration de l'expérience utilisateur à travers des interfaces intuitives et réactives.",
      'Conception, développement et déploiement de fonctionnalités sur mesure, adaptées aux besoins de chaque client.',
    ],
    tags: ['Web', 'Sur mesure', 'Freelance', 'Maintenance'],
    current: 0,
    sortOrder: 3,
  },
];

export const SEED_SKILLS = [
  {
    name: 'Développement Fullstack',
    category: 'Développement',
    description:
      "Des interfaces soignées côté front, des bases solides côté back et des API RESTful qui font le pont. Je conçois des applications web complètes, de l'idée à la mise en production.",
    sortOrder: 1,
  },
  {
    name: "Intégration de l'intelligence artificielle",
    category: 'Intelligence artificielle',
    description:
      "Concevoir et intégrer des fonctionnalités basées sur l'IA au cœur des applications, pour automatiser ce qui peut l'être et enrichir réellement l'expérience utilisateur.",
    sortOrder: 2,
  },
  {
    name: 'Programmation Web',
    category: 'Web · Bureau · Mobile',
    description:
      "Applications web dynamiques, composants réutilisables, logiciels de bureau et, à l'occasion, applications mobiles : je construis pour le bon support, avec performance et maintenabilité en tête.",
    sortOrder: 3,
  },
  {
    name: 'Gestion de projet',
    category: 'Pilotage',
    description:
      "Planification, développement, tests, mise en production et maintenance : je pilote le projet de bout en bout, en gardant le cap sur le besoin réel.",
    sortOrder: 4,
  },
  {
    name: 'Résolution de problèmes',
    category: 'Performance & UX',
    description:
      "Un bug tenace, une interface lente, un parcours confus ? J'analyse, j'optimise et je simplifie, jusqu'à ce que tout coule de source.",
    sortOrder: 5,
  },
];

export const SEED_EDUCATIONS = [
  {
    degree: 'Licence en Génie logiciel',
    school: 'ESGIS Bénin',
    location: 'Cotonou, Bénin',
    period: 'Septembre 2021 — Juin 2024',
    description: '',
    sortOrder: 1,
  },
  {
    degree: 'Baccalauréat',
    school: 'Martin Luther King',
    location: 'Cotonou, Bénin',
    period: 'Septembre 2018 — Juin 2021',
    description: '',
    sortOrder: 2,
  },
];

export const SEED_PROJECTS = [
  {
    slug: 'kamgoko-intelligence-artificielle',
    title: "Des fonctionnalités IA en production",
    category: 'Produit · IA',
    year: '2026',
    client: 'Kamgoko',
    summary:
      "Concevoir, intégrer et livrer des fonctionnalités d'intelligence artificielle au cœur des applications de l'entreprise.",
    challenge:
      "Chez Kamgoko, l'enjeu est de faire passer l'IA du concept à un usage réel : des fonctionnalités utiles, intégrées aux applications existantes et prêtes pour la production.",
    approach:
      "Un travail à cheval entre front-end et back-end : comprendre le parcours utilisateur, concevoir la fonctionnalité, intégrer les API nécessaires, tester puis accompagner la mise en production.",
    details: [
      "Développement de fonctionnalités front-end et back-end sur les applications de l'entreprise.",
      "Conception et intégration de fonctionnalités basées sur l'intelligence artificielle.",
      "Intégration d'API, tests et mise en production des nouvelles fonctionnalités.",
    ],
    tags: ['Fullstack', 'Intelligence artificielle', 'API', 'Tests', 'Production'],
    cover: 'acid',
    featured: 1,
    published: 1,
    sortOrder: 1,
  },
  {
    slug: 'intside-interfaces-produit',
    title: 'Des interfaces produit qui tiennent la cadence',
    category: 'Front-end · UX',
    year: '2024 — 2025',
    client: 'Intside',
    summary:
      'Transformer des besoins clients en interfaces web dynamiques, performantes et faciles à maintenir.',
    challenge:
      "Sur des besoins clients variés, il fallait livrer vite sans sacrifier la qualité : des interfaces cohérentes, fluides et durables, pensées avec les équipes design et produit.",
    approach:
      "Collaboration étroite avec le design et le produit, découpage en composants réutilisables, intégration d'API RESTful et optimisation continue des performances.",
    details: [
      "Participation à la conception et à l'implémentation de fonctionnalités selon les besoins clients.",
      "Collaboration avec les équipes design et produit pour améliorer l'interface et l'expérience utilisateur.",
      "Optimisation des performances des applications et mise en œuvre des bonnes pratiques de développement.",
      "Développement d'interfaces web dynamiques et de composants réutilisables, faciles à maintenir.",
      "Intégration d'API RESTful pour assurer la communication entre le front-end et le back-end.",
    ],
    tags: ['Front-end', 'Design & produit', 'Composants réutilisables', 'API RESTful', 'Performance'],
    cover: 'flame',
    featured: 1,
    published: 1,
    sortOrder: 2,
  },
  {
    slug: 'freelance-applications-sur-mesure',
    title: 'Des applications web sur mesure à Cotonou',
    category: 'Freelance · Web',
    year: '2021 — 2024',
    client: 'Clients particuliers & professionnels — Cotonou',
    summary:
      "Accompagner des clients locaux de la première idée jusqu'au déploiement, avec des solutions adaptées à chaque besoin.",
    challenge:
      "Chaque client avait son métier, son rythme et ses contraintes. Il fallait écouter, cadrer, puis construire une solution réellement sur mesure — et assurer la suite.",
    approach:
      "Une prise en charge complète : planification, développement, tests, déploiement et maintenance. Le tout avec une exigence constante sur l'expérience utilisateur et les performances.",
    details: [
      "Développement personnalisé d'applications web pour divers clients dans la région de Cotonou.",
      'Gestion complète de projets freelance, incluant la planification, le développement, les tests et la maintenance.',
      "Optimisation des performances et amélioration de l'expérience utilisateur à travers des interfaces intuitives et réactives.",
      'Conception, développement et déploiement de fonctionnalités sur mesure, adaptées aux besoins de chaque client.',
    ],
    tags: ['Web', 'Sur mesure', 'Planification', 'Déploiement', 'Maintenance'],
    cover: 'bone',
    featured: 1,
    published: 1,
    sortOrder: 3,
  },
  {
    slug: 'big-2027',
    title: 'BIG 2027 — Le prochain chapitre',
    category: 'Vision · Cap 2027',
    year: '2027',
    client: 'Le prochain terrain de jeu',
    summary:
      "Un cap clair pour voir plus grand : des produits plus ambitieux, une IA utile et une exigence internationale depuis Cotonou.",
    challenge:
      "Après plus de quatre ans à livrer des solutions qui font la différence, la suite ne peut pas être une simple répétition. 2027 est le moment de changer d'échelle.",
    approach:
      "Élever le niveau : penser produit avant de penser fonctionnalité, choisir les projets qui ont un vrai impact et s'entourer des bonnes énergies pour construire plus grand.",
    details: [
      "Voir plus grand : concevoir des produits qui durent et qui marquent, au-delà de la mission ponctuelle.",
      "Mettre l'IA au service de l'utile, avec des fonctionnalités qui apportent une vraie valeur.",
      "Porter depuis Cotonou une exigence de niveau international et construire avec les bonnes personnes.",
    ],
    tags: ['Vision', 'Produit', 'IA utile', 'Impact', 'Cotonou'],
    cover: 'cobalt',
    featured: 1,
    published: 1,
    sortOrder: 4,
  },
];