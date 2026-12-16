import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { buildFaq } from '../shared/faq';
import type { ContentPayload, Education, Experience, Project, Skill } from '../shared/types';
import { config } from './config';
import { getPublicContent } from './db';

const GITHUB_PROFILE = 'https://github.com/enockmigjr';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(value: string): string {
  return escapeHtml(value).replace(/'/g, '&apos;');
}

function jsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function splitList(value: string): string[] {
  return value
    .split(/[,;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function phoneE164(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

function markdownLink(label: string, url: string): string {
  return `[${label.replace(/[[\]]/g, '\\$&')}](${url})`;
}

export function siteOrigin(req: Request): string {
  if (config.publicUrl) return config.publicUrl;
  const host = req.get('host') || `localhost:${config.port}`;
  return `${req.protocol}://${host}`;
}

export function renderRobots(req: Request): string {
  const origin = siteOrigin(req);
  const aiBots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-Web', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider'];
  const groups = [
    'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/',
    ...aiBots.map((bot) => `User-agent: ${bot}\nAllow: /\nDisallow: /admin\nDisallow: /api/`),
  ];
  return `${groups.join('\n\n')}\n\nSitemap: ${origin}/sitemap.xml\n# Résumé lisible par les moteurs génératifs : ${origin}/llms.txt\n# Version complète : ${origin}/llms-full.txt\n`;
}

export async function renderSitemap(req: Request): Promise<string> {
  const origin = siteOrigin(req);
  const { projects } = await getPublicContent();
  const today = new Date().toISOString().slice(0, 10);
  const entries = [
    `  <url><loc>${escapeXml(`${origin}/`)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    ...projects.map((project) => {
      const lastmod = (project.updatedAt || '').slice(0, 10) || today;
      return `  <url><loc>${escapeXml(`${origin}/chantiers/${project.slug}`)}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`;
    }),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

function renderExperienceLine(experience: Experience): string {
  const place = experience.location ? ` — ${experience.location}` : '';
  return `${experience.role} chez ${experience.company} (${experience.period})${place}`;
}

function renderEducationLine(education: Education): string {
  const place = education.location ? ` — ${education.location}` : '';
  return `${education.degree} — ${education.school} (${education.period})${place}`;
}

function renderProjectLine(project: Project, origin: string): string {
  return `${markdownLink(project.title, `${origin}/chantiers/${project.slug}`)} — ${project.category} · ${project.summary}`;
}

function renderSkillLine(skill: Skill): string {
  return `${skill.name}${skill.category ? ` (${skill.category})` : ''}${skill.description ? ` : ${skill.description}` : ''}`;
}

export async function renderLlmsTxt(req: Request): Promise<string> {
  const origin = siteOrigin(req);
  const content = await getPublicContent();
  const { settings, experiences, projects, skills, educations } = content;
  const faq = buildFaq(content);
  const lines: string[] = [
    `# ${settings.name}`,
    '',
    `> ${settings.role} basé à ${settings.location}. ${settings.seoDescription}`,
    '',
    `Site officiel : ${origin}/`,
    `Dernière mise à jour : ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## Profil',
    '',
    `- Nom complet : ${settings.name}`,
    `- Rôle : ${settings.role}`,
    `- Spécialité : ${settings.specialty}`,
    `- Localisation : ${settings.location} (fuseau ${settings.timezone})`,
    `- Disponibilité : ${settings.availability}`,
    `- Langues : ${settings.languages}`,
    `- E-mail : ${settings.email}`,
    `- Téléphone : ${settings.phone}`,
    `- CV (PDF) : ${origin}${settings.cvUrl}`,
    '',
    '## Résumé',
    '',
    settings.heroDescription,
    '',
    settings.bio,
    '',
    '## Chantiers',
    '',
    ...projects.map((project) => `- ${renderProjectLine(project, origin)}`),
    '',
    '## Compétences',
    '',
    ...skills.map((skill) => `- ${skill.name}`),
    '',
    '## Parcours',
    '',
    ...experiences.map((experience) => `- ${renderExperienceLine(experience)}`),
    '',
    '## Formation',
    '',
    ...educations.map((education) => `- ${renderEducationLine(education)}`),
    '',
    '## Questions fréquentes',
    '',
    ...faq.flatMap((item) => [`### ${item.question}`, '', item.answer, '']),
    '## Pages',
    '',
    `- ${markdownLink('Accueil', `${origin}/`)}`,
    ...projects.map((project) => `- ${markdownLink(project.title, `${origin}/chantiers/${project.slug}`)}`),
    `- ${markdownLink('Sitemap', `${origin}/sitemap.xml`)}`,
    `- ${markdownLink('Version complète pour LLM', `${origin}/llms-full.txt`)}`,
    '',
  ];
  return `${lines.join('\n')}\n`;
}

export async function renderLlmsFull(req: Request): Promise<string> {
  const origin = siteOrigin(req);
  const content = await getPublicContent();
  const { settings, experiences, projects, skills, educations } = content;
  const faq = buildFaq(content);
  const lines: string[] = [
    `# ${settings.name} — ${settings.role}`,
    '',
    `> ${settings.seoDescription}`,
    '',
    `Source : ${origin}/ · CV : ${origin}${settings.cvUrl} · Sitemap : ${origin}/sitemap.xml`,
    '',
    '## Identité',
    '',
    `- Nom : ${settings.name}`,
    `- Rôle : ${settings.role}`,
    `- Spécialité : ${settings.specialty}`,
    `- Localisation : ${settings.location}`,
    `- Fuseau horaire : ${settings.timezone}`,
    `- Disponibilité : ${settings.availability}`,
    `- Langues : ${settings.languages}`,
    `- E-mail : ${settings.email}`,
    `- Téléphone : ${settings.phone}`,
    `- GitHub : ${GITHUB_PROFILE}`,
    '',
    '## Présentation',
    '',
    settings.heroDescription,
    '',
    settings.bio,
    '',
    settings.aboutExtra,
    '',
    '## Chapitres et chantiers',
    '',
  ];

  for (const project of projects) {
    lines.push(`### ${project.title}`, '', `${project.category} · ${project.year}${project.client ? ` · ${project.client}` : ''}`, '', project.summary, '');
    if (project.challenge) lines.push(`**Enjeu.** ${project.challenge}`, '');
    if (project.approach) lines.push(`**Approche.** ${project.approach}`, '');
    if (project.details.length > 0) {
      lines.push('**Points clés.**', ...project.details.map((detail) => `- ${detail}`), '');
    }
    if (project.tags.length > 0) lines.push(`**Mots-clés.** ${project.tags.join(', ')}`, '');
    lines.push(`Page : ${origin}/chantiers/${project.slug}`, '');
  }

  lines.push('## Compétences', '');
  for (const skill of skills) lines.push(`- ${renderSkillLine(skill)}`);

  lines.push('', '## Expériences professionnelles', '');
  for (const experience of experiences) {
    lines.push(`### ${experience.role} — ${experience.company}`, '', `${experience.period}${experience.location ? ` · ${experience.location}` : ''}`, '');
    if (experience.summary) lines.push(experience.summary, '');
    if (experience.bullets.length > 0) lines.push(...experience.bullets.map((bullet) => `- ${bullet}`), '');
    if (experience.tags.length > 0) lines.push(`Mots-clés : ${experience.tags.join(', ')}`, '');
  }

  lines.push('## Formation', '');
  for (const education of educations) {
    lines.push(`### ${education.degree} — ${education.school}`, '', `${education.period}${education.location ? ` · ${education.location}` : ''}`, '');
    if (education.description) lines.push(education.description, '');
  }

  lines.push(`## BIG ${settings.bigYear} — ${settings.bigEyebrow}`, '', settings.bigManifesto, '');
  settings.bigPillars.forEach((pillar, index) => {
    lines.push(`${index + 1}. **${pillar.title}** — ${pillar.text}`);
  });
  lines.push('', '## Questions fréquentes', '');
  for (const item of faq) lines.push(`### ${item.question}`, '', item.answer, '');

  lines.push('## Contact', '', `- E-mail : ${settings.email}`, `- Téléphone : ${settings.phone}`, `- Localisation : ${settings.location}`, `- Formulaire : ${origin}/#contact`, '');

  return `${lines.join('\n')}\n`;
}

let cachedHtml: string | null = null;

function baseHtml(): string {
  if (cachedHtml === null) {
    cachedHtml = fs.readFileSync(path.join(config.distDir, 'app-shell.html'), 'utf8');
  }
  return cachedHtml;
}

function replaceMeta(html: string, attr: 'name' | 'property', key: string, value: string): string {
  const pattern = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*("\\s*/?>)`, 'i');
  if (pattern.test(html)) {
    return html.replace(pattern, (_match, start: string, end: string) => `${start}${escapeHtml(value)}${end}`);
  }
  return html.replace('</head>', `    <meta ${attr}="${key}" content="${escapeHtml(value)}" />\n  </head>`);
}

function buildGraph(origin: string, pathname: string, content: ContentPayload, project: Project | undefined, isAdmin: boolean) {
  const { settings, experiences, skills, educations } = content;
  const personId = `${origin}/#person`;
  const websiteId = `${origin}/#website`;
  const faq = buildFaq(content);
  const currentJob = experiences.find((experience) => experience.current) ?? experiences[0];
  const sameAs = [GITHUB_PROFILE];
  const pageUrl = project ? `${origin}/chantiers/${project.slug}` : `${origin}${pathname === '/' ? '/' : pathname}`;
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Person',
      '@id': personId,
      name: settings.name,
      alternateName: settings.shortName,
      jobTitle: settings.role,
      description: settings.seoDescription,
      url: `${origin}/`,
      image: { '@type': 'ImageObject', url: `${origin}/og-image.png`, width: 1200, height: 630 },
      email: `mailto:${settings.email}`,
      telephone: phoneE164(settings.phone),
      address: {
        '@type': 'PostalAddress',
        addressLocality: settings.location.split(',')[0].trim(),
        addressCountry: 'BJ',
      },
      knowsLanguage: splitList(settings.languages),
      knowsAbout: Array.from(new Set([...skills.map((skill) => skill.name), settings.specialty].filter(Boolean))),
      hasOccupation: {
        '@type': 'Occupation',
        name: settings.role,
        occupationLocation: { '@type': 'City', name: 'Cotonou' },
        skills: skills.map((skill) => skill.name).join(', '),
      },
      alumniOf: educations.map((education) => ({
        '@type': 'EducationalOrganization',
        name: education.school,
        ...(education.degree ? { educationalCredentialAwarded: education.degree } : {}),
      })),
      ...(currentJob && currentJob.company && !/indépendant/i.test(currentJob.company)
        ? { worksFor: { '@type': 'Organization', name: currentJob.company } }
        : {}),
      sameAs,
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: `${origin}/`,
      name: `${settings.name} — ${settings.role}`,
      description: settings.seoDescription,
      inLanguage: 'fr-FR',
      publisher: { '@id': personId },
      about: { '@id': personId },
    },
  ];

  if (isAdmin) return graph;

  if (project) {
    graph.push({
      '@type': 'CreativeWork',
      '@id': `${pageUrl}#work`,
      url: pageUrl,
      name: project.title,
      headline: project.title,
      description: project.summary,
      genre: project.category,
      keywords: project.tags.join(', '),
      dateModified: project.updatedAt || undefined,
      inLanguage: 'fr-FR',
      author: { '@id': personId },
      creator: { '@id': personId },
      about: { '@id': personId },
      isPartOf: { '@id': websiteId },
      mainEntityOfPage: { '@id': `${pageUrl}#webpage` },
    });
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Chantiers', item: `${origin}/#chantiers` },
        { '@type': 'ListItem', position: 3, name: project.title, item: pageUrl },
      ],
    });
  } else if (pathname === '/') {
    graph.push({
      '@type': 'ProfilePage',
      '@id': `${origin}/#webpage`,
      url: `${origin}/`,
      name: settings.seoTitle,
      description: settings.seoDescription,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': websiteId },
      about: { '@id': personId },
      mainEntity: { '@id': personId },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['.hero__title', '.hero__desc', '.faq__answer'],
      },
    });
    graph.push({
      '@type': 'FAQPage',
      '@id': `${origin}/#faq`,
      url: `${origin}/#faq`,
      name: `Questions fréquentes — ${settings.name}`,
      inLanguage: 'fr-FR',
      isPartOf: { '@id': websiteId },
      about: { '@id': personId },
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
  }

  return graph;
}

export async function renderHtml(req: Request): Promise<string> {
  let html = baseHtml();
  const origin = siteOrigin(req);
  let pathname = req.path;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // chemin mal encodé : on garde le chemin brut
  }

  const content = await getPublicContent();
  const { settings, projects } = content;
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const projectMatch = /^\/chantiers\/([^/]+)\/?$/.exec(pathname);
  const project = projectMatch ? projects.find((item) => item.slug === projectMatch[1]) : undefined;
  const canonicalPath = project ? `/chantiers/${project.slug}` : pathname === '/' ? '/' : '';
  const image = `${origin}/og-image.png`;
  const defaultTitle = settings.seoTitle;
  const defaultDescription = settings.seoDescription;

  // Le JSON-LD statique est remplacé par un graphe complet calculé à la requête.
  html = html.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/i, '');
  html = html.replace(/content="\/og-image\.png"/g, `content="${escapeHtml(image)}"`);

  if (isAdmin) {
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(`Administration — ${settings.name}`)}</title>`);
    html = replaceMeta(html, 'name', 'robots', 'noindex, nofollow');
    html = replaceMeta(html, 'name', 'description', "Administration du portfolio d'Enock J. Mignanwande.");
  } else if (project) {
    const title = `${project.title} — ${settings.name}`;
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
    html = replaceMeta(html, 'name', 'description', project.summary);
    html = replaceMeta(html, 'property', 'og:type', 'article');
    html = replaceMeta(html, 'property', 'og:title', title);
    html = replaceMeta(html, 'property', 'og:description', project.summary);
    html = replaceMeta(html, 'name', 'twitter:title', title);
    html = replaceMeta(html, 'name', 'twitter:description', project.summary);
    if (project.updatedAt) html = replaceMeta(html, 'property', 'article:modified_time', project.updatedAt);
  } else if (pathname !== '/') {
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(`Page introuvable — ${settings.name}`)}</title>`);
    html = replaceMeta(html, 'name', 'robots', 'noindex, follow');
  } else {
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(defaultTitle)}</title>`);
    html = replaceMeta(html, 'name', 'description', defaultDescription);
    html = replaceMeta(html, 'property', 'og:title', defaultTitle);
    html = replaceMeta(html, 'property', 'og:description', defaultDescription);
    html = replaceMeta(html, 'name', 'twitter:title', defaultTitle);
    html = replaceMeta(html, 'name', 'twitter:description', defaultDescription);
  }

  const extras: string[] = [];
  if (canonicalPath) {
    const url = `${origin}${canonicalPath}`;
    extras.push(`<link rel="canonical" href="${escapeHtml(url)}" />`);
    extras.push(`<meta property="og:url" content="${escapeHtml(url)}" />`);
  }
  extras.push(`<link rel="alternate" type="text/plain" title="Résumé pour moteurs génératifs" href="${escapeHtml(`${origin}/llms.txt`)}" />`);
  if (!isAdmin) {
    const graph = buildGraph(origin, pathname, content, project, false);
    extras.push(`<script type="application/ld+json">${jsonLd({ '@context': 'https://schema.org', '@graph': graph })}</script>`);
  }

  if (extras.length > 0) {
    html = html.replace('</head>', `    ${extras.join('\n    ')}\n  </head>`);
  }

  return html;
}