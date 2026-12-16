import { z } from 'zod';

const cleanString = (min: number, max: number, label: string) =>
  z.string({ error: `${label} est requis.` }).trim().min(min, `${label} est requis.`).max(max, `${label} est trop long.`);

const optionalString = (max: number, label = 'Ce champ') =>
  z.string({ error: `${label} est invalide.` }).trim().max(max, `${label} est trop long.`).optional().default('');

const stringList = (maxItems: number, maxLength: number, label: string) =>
  z.array(z.string().trim().max(maxLength, `${label} : entrée trop longue.`)).max(maxItems, `${label} : trop d’entrées.`).optional().default([]);

export const settingsSchema = z.object({
  name: cleanString(2, 120, 'Le nom'),
  shortName: cleanString(1, 60, 'Le prénom'),
  initials: cleanString(1, 6, 'Les initiales'),
  role: cleanString(2, 120, 'Le rôle'),
  specialty: cleanString(2, 160, 'La spécialité'),
  email: z.email('Adresse e-mail invalide.').max(200, 'Adresse e-mail trop longue.').transform((value) => value.trim().toLowerCase()),
  phone: cleanString(5, 40, 'Le téléphone'),
  location: cleanString(2, 120, 'La localisation'),
  timezone: cleanString(3, 64, 'Le fuseau horaire'),
  availability: optionalString(160, 'La disponibilité'),
  languages: optionalString(120, 'Les langues'),
  cvUrl: cleanString(1, 300, 'Le lien du CV'),
  heroKicker: optionalString(200, 'Le surtitre'),
  heroLine1: cleanString(1, 60, 'La ligne 1 du titre'),
  heroLine2: cleanString(1, 60, 'La ligne 2 du titre'),
  heroLineItalic: cleanString(1, 80, 'La ligne italique'),
  heroDescription: cleanString(10, 600, 'La description du hero'),
  aboutTitle: cleanString(5, 220, 'Le titre À propos'),
  bio: cleanString(20, 1200, 'La biographie'),
  aboutExtra: optionalString(1200, 'Le paragraphe complémentaire'),
  bigYear: z.string().trim().regex(/^\d{4}$/, 'L’année doit contenir 4 chiffres.'),
  bigEyebrow: optionalString(100, 'Le surtitre 2027'),
  bigManifesto: cleanString(20, 1200, 'Le manifeste 2027'),
  bigPillars: z
    .array(
      z.object({
        title: cleanString(2, 80, 'Le titre du pilier'),
        text: cleanString(5, 400, 'Le texte du pilier'),
      })
    )
    .min(1, 'Ajoutez au moins un pilier.')
    .max(4, 'Quatre piliers au maximum.'),
  contactTitle: cleanString(2, 60, 'Le titre de contact'),
  contactItalic: cleanString(2, 80, 'La ligne italique de contact'),
  contactText: cleanString(10, 600, 'Le texte de contact'),
  seoTitle: cleanString(10, 90, 'Le titre SEO'),
  seoDescription: cleanString(30, 200, 'La description SEO'),
});

export const accountSchema = z.object({
  name: cleanString(2, 80, 'Le nom'),
  email: z.email('Adresse e-mail invalide.').max(200).transform((value) => value.trim().toLowerCase()),
});

export const passwordSchema = z.object({
  currentPassword: z.string({ error: 'Le mot de passe actuel est requis.' }).min(1, 'Le mot de passe actuel est requis.').max(200),
  newPassword: z
    .string({ error: 'Le nouveau mot de passe est requis.' })
    .min(10, 'Le nouveau mot de passe doit contenir au moins 10 caractères.')
    .max(200, 'Le nouveau mot de passe est trop long.')
    .regex(/[A-Za-z]/, 'Le nouveau mot de passe doit contenir au moins une lettre.')
    .regex(/[0-9]/, 'Le nouveau mot de passe doit contenir au moins un chiffre.'),
});

export const loginSchema = z.object({
  email: z.email('Adresse e-mail invalide.').max(200).transform((value) => value.trim().toLowerCase()),
  password: z.string({ error: 'Mot de passe requis.' }).min(1, 'Mot de passe requis.').max(200),
});

export const experienceInputSchema = z.object({
  role: cleanString(2, 120, 'Le poste'),
  company: cleanString(2, 120, 'L’entreprise'),
  period: cleanString(2, 80, 'La période'),
  location: optionalString(120, 'Le lieu'),
  summary: optionalString(500, 'Le résumé'),
  bullets: stringList(15, 400, 'Les missions'),
  tags: stringList(12, 40, 'Les tags'),
  current: z.boolean().optional().default(false),
});

export const projectInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Le slug doit contenir uniquement des minuscules, chiffres et tirets.')
    .optional()
    .or(z.literal('')),
  title: cleanString(2, 160, 'Le titre'),
  category: optionalString(80, 'La catégorie'),
  year: optionalString(40, 'L’année'),
  client: optionalString(120, 'Le client / contexte'),
  summary: cleanString(5, 600, 'L’accroche'),
  challenge: optionalString(4000, 'Le contexte'),
  approach: optionalString(4000, 'L’approche'),
  details: stringList(15, 500, 'Les livrables'),
  tags: stringList(12, 40, 'Les tags'),
  cover: z.enum(['acid', 'flame', 'bone', 'cobalt', 'ink'], { error: 'Thème de couverture invalide.' }),
  featured: z.boolean().optional().default(true),
  published: z.boolean().optional().default(true),
});

export const skillInputSchema = z.object({
  name: cleanString(2, 120, 'La compétence'),
  category: optionalString(80, 'La catégorie'),
  description: optionalString(800, 'La description'),
});

export const educationInputSchema = z.object({
  degree: cleanString(2, 160, 'Le diplôme'),
  school: cleanString(2, 160, 'L’établissement'),
  location: optionalString(120, 'Le lieu'),
  period: optionalString(80, 'La période'),
  description: optionalString(800, 'La description'),
});

export const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Liste vide.').max(300, 'Trop d’éléments.'),
});

export const visitorNoteSchema = z.object({
  note: optionalString(1000, 'La note'),
});

export const messageUpdateSchema = z.object({
  status: z.enum(['new', 'read', 'replied', 'archived'], { error: 'Statut invalide.' }),
});

export const purgeSchema = z.object({
  days: z.coerce.number().int().min(1, 'Minimum 1 jour.').max(3650, 'Maximum 3650 jours.').optional().default(90),
});

export const contactSchema = z.object({
  name: cleanString(2, 100, 'Le nom'),
  email: z.email('Adresse e-mail invalide.').max(200, 'Adresse e-mail trop longue.').transform((value) => value.trim().toLowerCase()),
  company: optionalString(120, 'L’entreprise'),
  subject: optionalString(140, 'Le sujet'),
  message: z.string({ error: 'Le message est requis.' }).trim().min(10, 'Le message doit contenir au moins 10 caractères.').max(5000, 'Le message est trop long (5000 caractères maximum).'),
  visitorId: z.uuid().optional().nullable().catch(null),
  website: z.string().optional().default(''),
});

const pathSchema = z
  .string({ error: 'Chemin invalide.' })
  .trim()
  .min(1, 'Chemin invalide.')
  .max(300, 'Chemin trop long.')
  .regex(/^\/(?!\/)[A-Za-z0-9\-._~!$&'()*+,;=:@%/]*$/, 'Chemin invalide.');

const shortText = (max: number) => z.string().trim().max(max).optional().default('');

export const trackSessionSchema = z.object({
  visitorId: z.uuid().optional().nullable().catch(null),
  path: pathSchema,
  title: shortText(200),
  referrer: shortText(1000),
  screen: shortText(40),
  language: shortText(20),
  timezone: shortText(64),
  utmSource: shortText(100),
  utmMedium: shortText(100),
  utmCampaign: shortText(100),
});

export const trackPageviewSchema = z.object({
  visitorId: z.uuid(),
  visitId: z.uuid(),
  path: pathSchema,
  title: shortText(200),
});

export const trackHeartbeatSchema = z.object({
  visitorId: z.uuid(),
  visitId: z.uuid(),
  pageviewId: z.number().int().positive().optional().nullable().catch(null),
});

export const trackEventSchema = z.object({
  visitorId: z.uuid(),
  visitId: z.uuid().optional().nullable().catch(null),
  type: z.enum(['cv_download', 'contact_click', 'project_view', 'email_click', 'phone_click'], { error: 'Type d’événement invalide.' }),
  label: shortText(140),
  path: pathSchema,
});

export const overviewQuerySchema = z.object({
  days: z.coerce.number().int().refine((value) => [7, 14, 30, 90].includes(value), 'Période invalide.').catch(30),
});

export const visitorListQuerySchema = z.object({
  period: z.coerce.number().int().refine((value) => [7, 30, 90, 3650].includes(value), 'Période invalide.').catch(30),
  status: z.enum(['all', 'identified', 'anonymous']).catch('all'),
  q: z.string().trim().max(120).catch(''),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(25),
});

export const messageListQuerySchema = z.object({
  status: z.enum(['all', 'new', 'read', 'replied', 'archived']).catch('all'),
  q: z.string().trim().max(120).catch(''),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
  limit: z.coerce.number().int().min(1).max(100).catch(50),
});