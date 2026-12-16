// Tests d'intégration de l'API — portfolio Enock J. Mignanwande (BIG 2027)
// Prérequis : `npm run build` (le test lance dist-server/index.js sur une base temporaire isolée).
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = process.cwd();
const PORT = Number(process.env.TEST_API_PORT || 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(os.tmpdir(), `emj-api-test-${Date.now()}-${process.pid}.db`);
const ADMIN_EMAIL = 'admin@test.local';
const ADMIN_PASSWORD = 'TestAdmin!2027';
const NEW_PASSWORD = 'NouveauAdmin!2027';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const BOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

let passed = 0;
let failed = 0;
const failures = [];

function fmt(value) {
  return typeof value === 'string' ? `"${value.slice(0, 220)}"` : JSON.stringify(value)?.slice(0, 220);
}

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    failed += 1;
    failures.push(`${name}: ${error.message}`);
    console.log(`  FAIL ${name}\n       ${String(error.message).split('\n').join('\n       ')}`);
  }
}

function group(title) {
  console.log(`\n# ${title}`);
}

function eq(actual, expected, label = '') {
  if (actual !== expected) {
    throw new Error(`${label ? label + ' — ' : ''}attendu ${fmt(expected)}, obtenu ${fmt(actual)}`);
  }
}

function ok(value, label = 'condition') {
  if (!value) throw new Error(`${label} fausse`);
}

function includes(haystack, needle, label = '') {
  if (!String(haystack).includes(needle)) {
    throw new Error(`${label ? label + ' — ' : ''}${fmt(needle)} introuvable dans ${fmt(String(haystack).slice(0, 300))}`);
  }
}

async function req(method, urlPath, { body, headers = {}, cookie, rawBody } = {}) {
  const h = { 'User-Agent': UA, ...headers };
  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    if (!h['Content-Type']) h['Content-Type'] = 'application/json';
  } else if (body !== undefined) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (cookie) h.Cookie = cookie;
  const res = await fetch(BASE + urlPath, { method, headers: h, body: payload, redirect: 'manual' });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* réponse non JSON */ }
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  return { status: res.status, headers: res.headers, text, json, setCookies };
}

function pickCookie(setCookies, name = 'emj_admin') {
  for (const line of setCookies) {
    const match = new RegExp(`^${name}=([^;]+)`).exec(line);
    if (match) return `${name}=${match[1]}`;
  }
  return '';
}

function findSetCookie(setCookies, name = 'emj_admin') {
  return setCookies.find((line) => line.startsWith(`${name}=`)) || '';
}

const CSRF = { 'X-Requested-With': 'emj-admin' };

function adminReq(method, urlPath, { body, cookie, headers = {} } = {}) {
  return req(method, `/api/admin${urlPath}`, { body, cookie, headers: { ...CSRF, ...headers } });
}

async function login(email = ADMIN_EMAIL, password = ADMIN_PASSWORD, extraHeaders = {}) {
  const res = await req('POST', '/api/admin/login', { body: { email, password }, headers: extraHeaders });
  return { ...res, cookie: pickCookie(res.setCookies) };
}

// ---------- Démarrage du serveur isolé ----------
const distEntry = path.join(ROOT, 'dist-server', 'index.js');
if (!fs.existsSync(distEntry)) {
  console.error('dist-server/index.js introuvable : lancez « npm run build » avant les tests.');
  process.exit(1);
}
for (const suffix of ['', '-wal', '-shm', '-journal']) {
  fs.rmSync(DB_PATH + suffix, { force: true });
}

const child = spawn(process.execPath, [distEntry], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: String(PORT),
    DATABASE_PATH: DB_PATH,
    TURSO_DATABASE_URL: '',
    TURSO_AUTH_TOKEN: '',
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    ANALYTICS_SALT: 'sel-de-test-api-2027',
    PUBLIC_URL: '',
    NODE_ENV: 'production',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (chunk) => { serverLog += chunk; });
child.stderr.on('data', (chunk) => { serverLog += chunk; });

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Le serveur s'est arrêté prématurément.\n${serverLog}`);
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch { /* pas encore prêt */ }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Le serveur de test ne répond pas.\n${serverLog}`);
}

function cleanup() {
  try { child.kill(); } catch { /* déjà arrêté */ }
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    try { fs.rmSync(DB_PATH + suffix, { force: true }); } catch { /* ignoré */ }
  }
}
process.on('exit', cleanup);

// État partagé entre les groupes
const visitorId = randomUUID();
let visitId = '';
let firstPageviewId = 0;
let secondPageviewId = 0;
let sessionCookie = '';
let firstMessageId = 0;
let awaMessageId = 0;

try {
  await waitForServer();

  // =====================================================================
  group('1. Santé, contenu public, CV, SEO');
  // =====================================================================

  await check('GET /api/health répond ok', async () => {
    const res = await req('GET', '/api/health');
    eq(res.status, 200);
    eq(res.json.ok, true);
    eq(res.json.service, 'portfolio-emj');
  });

  await check('GET /api/content expose tout le CV (profil, expériences, compétences, formations, chantiers, BIG 2027)', async () => {
    const res = await req('GET', '/api/content');
    eq(res.status, 200);
    const { settings, experiences, projects, skills, educations } = res.json;
    eq(settings.name, 'Enock J. Mignanwande');
    eq(settings.role, 'Développeur Web et Bureau');
    eq(settings.email, 'mignanwandeenockjunior@gmail.com');
    eq(settings.phone, '+229 01 67 39 12 24');
    includes(settings.location, 'Cotonou');
    includes(settings.location, 'Bénin');
    includes(settings.languages, 'Français');
    eq(settings.cvUrl, '/cv/CV_Enock_Mignanwande.pdf');
    eq(settings.bigYear, '2027');
    ok(Array.isArray(settings.bigPillars) && settings.bigPillars.length === 4, '4 piliers BIG 2027');
    ok(settings.bigManifesto.length > 80, 'manifeste BIG 2027');

    eq(experiences.length, 3, 'expériences');
    const kamgoko = experiences.find((item) => item.company === 'Kamgoko');
    const intside = experiences.find((item) => item.company === 'Intside');
    const freelance = experiences.find((item) => item.company === 'Indépendant');
    ok(kamgoko && intside && freelance, 'les 3 expériences du CV');
    eq(kamgoko.role, 'Développeur Fullstack');
    eq(kamgoko.current, true);
    eq(kamgoko.period, 'Mai 2026 — Présent');
    eq(intside.role, 'Développeur Front-End');
    eq(intside.period, 'Juin 2024 — Novembre 2025');
    eq(freelance.role, 'Développeur Freelance');
    eq(freelance.period, 'Novembre 2021 — Mai 2024');
    for (const item of experiences) {
      ok(item.bullets.length >= 3, `bullets de ${item.company}`);
      ok(item.bullets.every((line) => line.trim().length > 10), `bullets non vides de ${item.company}`);
    }
    ok(kamgoko.bullets.length >= 3, 'bullets Kamgoko');
    ok(intside.bullets.length >= 5, 'bullets Intside');
    ok(freelance.bullets.length >= 4, 'bullets Freelance');

    const skillNames = skills.map((item) => item.name);
    for (const expected of ['Développement Fullstack', 'Programmation Web', 'Gestion de projet', 'Résolution de problèmes']) {
      ok(skillNames.includes(expected), `compétence ${expected}`);
    }
    ok(skillNames.some((name) => /intelligence artificielle/i.test(name)), 'compétence IA');

    eq(educations.length, 2, 'formations');
    ok(educations.some((item) => item.school === 'ESGIS Bénin' && /Licence/.test(item.degree) && /Génie logiciel/i.test(item.degree)), 'Licence ESGIS');
    ok(educations.some((item) => item.school === 'Martin Luther King' && /Baccalauréat/.test(item.degree)), 'Bac Martin Luther King');

    eq(projects.length, 4, 'chantiers publiés');
    ok(projects.every((item) => item.published === true), 'tous les chantiers seedés sont publiés');
    ok(projects.some((item) => item.slug === 'big-2027'), 'chantier BIG 2027');
  });

  await check('le CV PDF est téléchargeable', async () => {
    const res = await fetch(`${BASE}/cv/CV_Enock_Mignanwande.pdf`);
    eq(res.status, 200);
    includes(res.headers.get('content-type') || '', 'application/pdf');
    const buffer = Buffer.from(await res.arrayBuffer());
    ok(buffer.length > 50000, 'taille PDF > 50 Ko');
    eq(buffer.subarray(0, 5).toString('latin1'), '%PDF-');
  });

  await check('l’image Open Graph existe en PNG', async () => {
    const res = await fetch(`${BASE}/og-image.png`);
    eq(res.status, 200);
    eq(res.headers.get('content-type'), 'image/png');
    const buffer = Buffer.from(await res.arrayBuffer());
    ok(buffer.length > 50000, 'taille og-image > 50 Ko');
    eq(buffer.subarray(1, 4).toString('latin1'), 'PNG');
  });

  await check('robots.txt pointe vers un sitemap absolu et bloque /admin', async () => {
    const res = await req('GET', '/robots.txt');
    eq(res.status, 200);
    includes(res.headers.get('content-type') || '', 'text/plain');
    includes(res.text, 'Disallow: /admin');
    includes(res.text, 'Disallow: /api/');
    includes(res.text, `Sitemap: ${BASE}/sitemap.xml`);
  });

  await check('sitemap.xml liste la page d’accueil et les 4 chantiers publiés', async () => {
    const res = await req('GET', '/sitemap.xml');
    eq(res.status, 200);
    includes(res.headers.get('content-type') || '', 'application/xml');
    includes(res.text, '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    includes(res.text, `<loc>${BASE}/</loc>`);
    includes(res.text, `<loc>${BASE}/chantiers/kamgoko-intelligence-artificielle</loc>`);
    includes(res.text, `<loc>${BASE}/chantiers/intside-interfaces-produit</loc>`);
    includes(res.text, `<loc>${BASE}/chantiers/freelance-applications-sur-mesure</loc>`);
    includes(res.text, `<loc>${BASE}/chantiers/big-2027</loc>`);
  });

  await check('la page chantier est pré-rendue côté serveur (titre, description, canonical, og:image absolue)', async () => {
    const res = await fetch(`${BASE}/chantiers/kamgoko-intelligence-artificielle`, { headers: { Accept: 'text/html', 'User-Agent': UA } });
    eq(res.status, 200);
    const html = await res.text();
    includes(html, '<title>Des fonctionnalités IA en production — Enock J. Mignanwande</title>');
    includes(html, `<link rel="canonical" href="${BASE}/chantiers/kamgoko-intelligence-artificielle" />`);
    includes(html, `<meta property="og:image" content="${BASE}/og-image.png" />`);
    includes(html, `<meta property="og:url" content="${BASE}/chantiers/kamgoko-intelligence-artificielle" />`);
    includes(html, '<meta property="og:type" content="article" />');
    includes(html, 'id="root"');
  });

  await check('la page d’accueil expose canonical et og:url dynamiques', async () => {
    const res = await fetch(`${BASE}/`, { headers: { Accept: 'text/html', 'User-Agent': UA } });
    eq(res.status, 200);
    const html = await res.text();
    includes(html, `<link rel="canonical" href="${BASE}/" />`);
    includes(html, `<meta property="og:url" content="${BASE}/" />`);
    includes(html, `<meta property="og:image" content="${BASE}/og-image.png" />`);
    includes(html, 'id="root"');
  });

  await check('robots.txt déclare les crawlers IA et les résumés lisibles par les LLM', async () => {
    const res = await req('GET', '/robots.txt');
    for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) includes(res.text, `User-agent: ${bot}`);
    includes(res.text, `${BASE}/llms.txt`);
    includes(res.text, `${BASE}/llms-full.txt`);
  });

  await check('llms.txt et llms-full.txt exposent le profil, les chantiers, la FAQ et le contact', async () => {
    const short = await req('GET', '/llms.txt');
    eq(short.status, 200);
    includes(short.headers.get('content-type') || '', 'text/plain');
    includes(short.text, '# Enock J. Mignanwande');
    includes(short.text, 'Développeur Web et Bureau');
    includes(short.text, '## Questions fréquentes');
    includes(short.text, 'Qui est Enock J. Mignanwande ?');
    includes(short.text, `${BASE}/chantiers/kamgoko-intelligence-artificielle`);
    includes(short.text, 'mignanwandeenockjunior@gmail.com');
    const full = await req('GET', '/llms-full.txt');
    eq(full.status, 200);
    includes(full.headers.get('content-type') || '', 'text/plain');
    includes(full.text, '### Développeur Fullstack — Kamgoko');
    includes(full.text, 'ESGIS Bénin');
    includes(full.text, 'BIG 2027');
    includes(full.text, '## Questions fréquentes');
    ok(full.text.length > short.text.length, 'llms-full plus complet que llms.txt');
  });

  await check('l’accueil expose les données structurées AEO (ProfilePage, FAQPage, WebSite, Person) et les métadonnées géo', async () => {
    const html = await (await fetch(`${BASE}/`, { headers: { Accept: 'text/html', 'User-Agent': UA } })).text();
    for (const type of ['"Person"', '"WebSite"', '"ProfilePage"', '"FAQPage"', '"Question"', '"Answer"', '"SpeakableSpecification"']) {
      includes(html, type);
    }
    includes(html, 'name="geo.region" content="BJ"');
    includes(html, 'name="geo.placename" content="Cotonou, Bénin"');
    includes(html, `href="${BASE}/llms.txt"`);
    const detail = await (await fetch(`${BASE}/chantiers/big-2027`, { headers: { Accept: 'text/html', 'User-Agent': UA } })).text();
    includes(detail, '"BreadcrumbList"');
    includes(detail, '"CreativeWork"');
  });

  await check('les visuels réseaux sociaux du kit sont servis', async () => {
    const kit = await req('GET', '/social/kit.json');
    eq(kit.status, 200);
    ok(Array.isArray(kit.json.images) && kit.json.images.length >= 6, 'manifeste du kit');
    for (const file of ['linkedin-1200x627.png', 'instagram-1080x1080.png', 'story-1080x1920.png', 'x-1600x900.png', 'github-1280x640.png']) {
      const res = await fetch(`${BASE}/social/${file}`);
      eq(res.status, 200, file);
      eq(res.headers.get('content-type'), 'image/png', file);
    }
  });

  await check('l’admin est noindex et les routes inconnues aussi (soft-404)', async () => {
    const adminHtml = await (await fetch(`${BASE}/admin`, { headers: { Accept: 'text/html' } })).text();
    includes(adminHtml, '<meta name="robots" content="noindex, nofollow"');
    const unknown = await (await fetch(`${BASE}/une-route-inconnue`, { headers: { Accept: 'text/html' } })).text();
    includes(unknown, '<meta name="robots" content="noindex, follow"');
  });

  await check('les en-têtes de sécurité et la CSP sont présents', async () => {
    const res = await req('GET', '/');
    eq(res.headers.get('x-content-type-options'), 'nosniff');
    eq(res.headers.get('x-powered-by'), null, 'X-Powered-By');
    includes(res.headers.get('content-security-policy') || '', "default-src 'self'");
    includes(res.headers.get('content-security-policy') || '', "frame-ancestors 'none'");
    includes(res.headers.get('content-security-policy') || '', "script-src 'self'");
  });

  await check('une route API inconnue renvoie un 404 JSON', async () => {
    const res = await req('GET', '/api/nexiste-pas');
    eq(res.status, 404);
    ok(typeof res.json.error === 'string', 'message d’erreur JSON');
  });

  // =====================================================================
  group('2. Mesure d’audience first-party');
  // =====================================================================

  await check('une session visiteur est enregistrée (source, appareil, localisation estimée)', async () => {
    const res = await req('POST', '/api/track/session', {
      headers: { 'Accept-Language': 'fr-FR,fr;q=0.9', Referer: 'https://www.google.com/search?q=enock+developpeur' },
      body: {
        visitorId,
        path: '/',
        title: 'Enock J. Mignanwande — Portfolio',
        referrer: 'https://www.google.com/search?q=enock+developpeur',
        screen: '1920x1080',
        language: 'fr-FR',
        timezone: 'Africa/Porto-Novo',
        utmSource: '',
        utmMedium: '',
        utmCampaign: '',
      },
    });
    eq(res.status, 200);
    eq(res.json.tracked, true);
    eq(res.json.visitorId, visitorId);
    ok(typeof res.json.visitId === 'string' && res.json.visitId.length > 10, 'visitId');
    ok(Number.isInteger(res.json.pageviewId), 'pageviewId');
    visitId = res.json.visitId;
    firstPageviewId = res.json.pageviewId;
  });

  await check('les robots connus sont ignorés (tracked: false)', async () => {
    const res = await req('POST', '/api/track/session', {
      headers: { 'User-Agent': BOT_UA },
      body: { visitorId: randomUUID(), path: '/', title: 'Bot', referrer: '', screen: '', language: '', timezone: '' },
    });
    eq(res.status, 200);
    eq(res.json.tracked, false);
  });

  await check('une page vue supplémentaire est ajoutée à la session', async () => {
    const res = await req('POST', '/api/track/pageview', {
      body: { visitorId, visitId, path: '/chantiers/kamgoko-intelligence-artificielle', title: 'Des fonctionnalités IA en production' },
    });
    eq(res.status, 200);
    ok(Number.isInteger(res.json.pageviewId) && res.json.pageviewId !== firstPageviewId, 'nouveau pageviewId');
    secondPageviewId = res.json.pageviewId;
  });

  await check('le heartbeat met à jour la durée et le signal en direct', async () => {
    const res = await req('POST', '/api/track/heartbeat', { body: { visitorId, visitId, pageviewId: secondPageviewId } });
    eq(res.status, 204);
  });

  await check('un événement personnalisé (téléchargement CV) est accepté', async () => {
    const res = await req('POST', '/api/track/event', { body: { visitorId, visitId, type: 'cv_download', label: 'CV Enock', path: '/' } });
    eq(res.status, 204);
  });

  await check('les payloads de mesure invalides sont rejetés', async () => {
    const badPath = await req('POST', '/api/track/session', { body: { path: '//evil.example' } });
    eq(badPath.status, 400);
    const badEvent = await req('POST', '/api/track/event', { body: { visitorId, visitId, type: 'pirate', label: '', path: '/' } });
    eq(badEvent.status, 400);
    const unknownVisit = await req('POST', '/api/track/heartbeat', { body: { visitorId, visitId: randomUUID(), pageviewId: null } });
    eq(unknownVisit.status, 404);
    const unknownVisitor = await req('POST', '/api/track/event', { body: { visitorId: randomUUID(), visitId: null, type: 'cv_download', label: '', path: '/' } });
    eq(unknownVisitor.status, 404);
  });

  await check('une nouvelle session du même visiteur crée une visite distincte', async () => {
    const res = await req('POST', '/api/track/session', {
      body: { visitorId, path: '/', title: 'Retour', referrer: '', screen: '1920x1080', language: 'fr-FR', timezone: 'Africa/Porto-Novo' },
    });
    eq(res.status, 200);
    eq(res.json.tracked, true);
    ok(res.json.visitId !== visitId, 'visitId différent');
    eq(res.json.visitorId, visitorId);
  });
  // =====================================================================
  group('3. Formulaire de contact, honeypot et identification visiteur');
  // =====================================================================

  const contactBase = {
    visitorId,
    name: 'Awa Dossou',
    email: 'awa.dossou@example.com',
    company: 'Studio Test',
    subject: 'Application web',
    message: 'Bonjour Enock, je souhaite échanger autour d’une application web de gestion pour mon studio.',
    website: '',
  };

  await check('un message invalide est refusé avec un message clair', async () => {
    const res = await req('POST', '/api/contact', { body: { ...contactBase, email: 'pas-un-email' } });
    eq(res.status, 400);
    includes(res.json.error, 'e-mail');
  });

  await check('un message valide identifie le visiteur et crée la demande', async () => {
    const res = await req('POST', '/api/contact', { body: contactBase });
    eq(res.status, 201);
    eq(res.json.ok, true);
    ok(Number.isInteger(res.json.id), 'id du message');
    firstMessageId = res.json.id;
  });

  await check('le honeypot accepte silencieusement sans créer de message', async () => {
    const res = await req('POST', '/api/contact', { body: { ...contactBase, subject: 'Spam robot', website: 'http://spam.example' } });
    eq(res.status, 200);
    eq(res.json.ok, true);
    eq(res.json.id, undefined);
  });

  await check('deux autres demandes du même visiteur sont enregistrées', async () => {
    const second = await req('POST', '/api/contact', { body: { ...contactBase, subject: 'Intégration IA', message: 'Deuxième message : nous aimerions intégrer une fonctionnalité IA utile à notre outil métier.' } });
    eq(second.status, 201);
    awaMessageId = second.json.id;
    const third = await req('POST', '/api/contact', { body: { ...contactBase, subject: 'Logiciel de bureau', message: 'Troisième message : un logiciel de bureau fiable pour nos équipes terrain serait précieux.' } });
    eq(third.status, 201);
  });

  await check('le sixième envoi en moins de 15 minutes est limité (429)', async () => {
    const res = await req('POST', '/api/contact', { body: contactBase });
    eq(res.status, 429);
    ok(typeof res.json.error === 'string' && res.json.error.length > 10, 'message de limitation');
  });

  // =====================================================================
  group('4. Authentification admin, sessions, CSRF, mot de passe');
  // =====================================================================

  await check('sans session, l’administration répond 401', async () => {
    const res = await req('GET', '/api/admin/me');
    eq(res.status, 401);
  });

  await check('un mauvais mot de passe renvoie une erreur uniforme', async () => {
    const res = await req('POST', '/api/admin/login', { body: { email: ADMIN_EMAIL, password: 'Mauvais!2027' }, headers: { 'X-Forwarded-For': '198.51.100.10' } });
    eq(res.status, 401);
    eq(res.json.error, 'E-mail ou mot de passe incorrect.');
  });

  await check('la connexion valide pose un cookie HttpOnly, SameSite=Strict et renvoie l’utilisateur', async () => {
    const res = await login();
    eq(res.status, 200);
    eq(res.json.user.email, ADMIN_EMAIL);
    ok(res.cookie.startsWith('emj_admin='), 'cookie emj_admin');
    const raw = findSetCookie(res.setCookies);
    includes(raw, 'HttpOnly');
    includes(raw, 'SameSite=Strict');
    includes(raw, 'Path=/');
    sessionCookie = res.cookie;
  });

  await check('la session donne accès à /me et un cookie falsifié est refusé', async () => {
    const me = await req('GET', '/api/admin/me', { cookie: sessionCookie });
    eq(me.status, 200);
    eq(me.json.user.email, ADMIN_EMAIL);
    const bad = await req('GET', '/api/admin/me', { cookie: 'emj_admin=0'.repeat(32) });
    eq(bad.status, 401);
  });

  await check('les mutations sont protégées contre le CSRF (en-tête et origine)', async () => {
    const account = await req('GET', '/api/admin/me', { cookie: sessionCookie });
    const currentName = account.json.user.name;
    const noHeader = await req('PATCH', '/api/admin/account', { cookie: sessionCookie, body: { name: currentName, email: ADMIN_EMAIL } });
    eq(noHeader.status, 403);
    const evilOrigin = await adminReq('PATCH', '/account', { cookie: sessionCookie, body: { name: currentName, email: ADMIN_EMAIL }, headers: { Origin: 'http://evil.example' } });
    eq(evilOrigin.status, 403);
  });

  await check('la mise à jour du compte fonctionne avec un en-tête et une origine valides', async () => {
    const me = await req('GET', '/api/admin/me', { cookie: sessionCookie });
    const originalName = me.json.user.name;
    const update = await adminReq('PATCH', '/account', { cookie: sessionCookie, body: { name: 'Enock Test', email: ADMIN_EMAIL }, headers: { Origin: BASE } });
    eq(update.status, 200);
    eq(update.json.user.name, 'Enock Test');
    const restore = await adminReq('PATCH', '/account', { cookie: sessionCookie, body: { name: originalName, email: ADMIN_EMAIL } });
    eq(restore.status, 200);
    eq(restore.json.user.name, originalName);
    const invalid = await adminReq('PATCH', '/account', { cookie: sessionCookie, body: { name: originalName, email: 'pas-un-email' } });
    eq(invalid.status, 400);
  });

  await check('la révocation des autres sessions et la déconnexion fonctionnent', async () => {
    const other = await login();
    eq(other.status, 200);
    const revoke = await adminReq('POST', '/sessions/revoke-others', { cookie: other.cookie });
    eq(revoke.status, 200);
    eq(revoke.json.ok, true);
    ok(revoke.json.revoked >= 1, 'au moins une session révoquée');
    const oldSession = await req('GET', '/api/admin/me', { cookie: sessionCookie });
    eq(oldSession.status, 401);
    const keptSession = await req('GET', '/api/admin/me', { cookie: other.cookie });
    eq(keptSession.status, 200);
    const logout = await adminReq('POST', '/logout', { cookie: other.cookie });
    eq(logout.status, 204);
    const afterLogout = await req('GET', '/api/admin/me', { cookie: other.cookie });
    eq(afterLogout.status, 401);
    const fresh = await login();
    eq(fresh.status, 200);
    sessionCookie = fresh.cookie;
  });

  await check('le changement de mot de passe valide les règles et révoque les autres sessions', async () => {
    const wrongCurrent = await adminReq('POST', '/password', { cookie: sessionCookie, body: { currentPassword: 'PasLeBon!2027', newPassword: NEW_PASSWORD } });
    eq(wrongCurrent.status, 400);
    includes(wrongCurrent.json.error, 'actuel');
    const tooShort = await adminReq('POST', '/password', { cookie: sessionCookie, body: { currentPassword: ADMIN_PASSWORD, newPassword: 'court1' } });
    eq(tooShort.status, 400);
    const same = await adminReq('POST', '/password', { cookie: sessionCookie, body: { currentPassword: ADMIN_PASSWORD, newPassword: ADMIN_PASSWORD } });
    eq(same.status, 400);
    const bystander = await login(ADMIN_EMAIL, ADMIN_PASSWORD, { 'X-Forwarded-For': '198.51.100.21' });
    eq(bystander.status, 200);
    const changed = await adminReq('POST', '/password', { cookie: sessionCookie, body: { currentPassword: ADMIN_PASSWORD, newPassword: NEW_PASSWORD } });
    eq(changed.status, 200);
    eq(changed.json.ok, true);
    const revokedBystander = await req('GET', '/api/admin/me', { cookie: bystander.cookie });
    eq(revokedBystander.status, 401);
    const stillMe = await req('GET', '/api/admin/me', { cookie: sessionCookie });
    eq(stillMe.status, 200);
    const oldPassword = await login(ADMIN_EMAIL, ADMIN_PASSWORD, { 'X-Forwarded-For': '198.51.100.22' });
    eq(oldPassword.status, 401);
    const newPassword = await login(ADMIN_EMAIL, NEW_PASSWORD, { 'X-Forwarded-For': '198.51.100.23' });
    eq(newPassword.status, 200);
    const restored = await adminReq('POST', '/password', { cookie: sessionCookie, body: { currentPassword: NEW_PASSWORD, newPassword: ADMIN_PASSWORD } });
    eq(restored.status, 200);
    const back = await login(ADMIN_EMAIL, ADMIN_PASSWORD, { 'X-Forwarded-For': '198.51.100.24' });
    eq(back.status, 200);
  });

  await check('la connexion est limitée après 5 échecs (429 + Retry-After)', async () => {
    const ip = { 'X-Forwarded-For': '203.0.113.90' };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const bad = await req('POST', '/api/admin/login', { body: { email: ADMIN_EMAIL, password: `Faux${attempt}!2027` }, headers: ip });
      eq(bad.status, 401, `tentative ${attempt + 1}`);
    }
    const blocked = await req('POST', '/api/admin/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }, headers: ip });
    eq(blocked.status, 429);
    ok(Number(blocked.headers.get('retry-after')) > 0, 'Retry-After');
    includes(blocked.json.error, 'Trop de tentatives');
    const stillAllowed = await login(ADMIN_EMAIL, ADMIN_PASSWORD, { 'X-Forwarded-For': '198.51.100.25' });
    eq(stillAllowed.status, 200);
  });

  // =====================================================================
  group('5. Tableau de bord, visiteurs et messagerie');
  // =====================================================================

  await check('GET /api/admin/overview agrège des chiffres réels (jamais simulés)', async () => {
    const res = await adminReq('GET', '/overview?days=7', { cookie: sessionCookie });
    eq(res.status, 200);
    const data = res.json;
    eq(data.periodDays, 7);
    eq(data.kpis.visitors, 1, 'visiteurs uniques');
    eq(data.kpis.sessions, 2, 'sessions');
    eq(data.kpis.pageviews, 3, 'pages vues');
    ok(data.kpis.messages >= 3, 'messages reçus');
    eq(data.previous.visitors, 0, 'période précédente vide');
    eq(data.series.length, 7, 'série sur 7 jours');
    ok(data.live.count >= 1, 'visiteur en direct');
    ok(data.live.visitors.some((item) => item.visitorId === visitorId && item.path === '/'), 'visiteur en direct = notre visiteur');
    ok(data.sources.some((item) => item.label === 'Google' && item.count >= 1), 'source Google');
    ok(data.pages.some((item) => item.label === '/chantiers/kamgoko-intelligence-artificielle'), 'page chantier');
    ok(data.devices.some((item) => item.label === 'Ordinateur'), 'appareil Ordinateur');
    ok(data.locations.some((item) => item.label.includes('Cotonou')), 'localisation Cotonou');
    ok(data.recentVisitors.some((item) => item.id === visitorId && item.email === 'awa.dossou@example.com'), 'visiteur identifié dans les récents');
    const badPeriod = await adminReq('GET', '/overview?days=999', { cookie: sessionCookie });
    eq(badPeriod.status, 200);
    eq(badPeriod.json.periodDays, 30, 'période invalide ramenée à 30 jours');
  });

  await check('GET /api/admin/pulse reflète le direct et les messages non lus', async () => {
    const res = await adminReq('GET', '/pulse', { cookie: sessionCookie });
    eq(res.status, 200);
    ok(res.json.live >= 1, 'live');
    ok(res.json.unreadMessages >= 3, 'non lus');
    ok(res.json.newMessagesToday >= 3, 'nouveaux aujourd’hui');
  });

  await check('la liste des visiteurs se filtre (statut identifié, recherche, période)', async () => {
    const all = await adminReq('GET', '/visitors?period=7&status=all&limit=25', { cookie: sessionCookie });
    eq(all.status, 200);
    eq(all.json.total, 1);
    eq(all.json.page, 1);
    eq(all.json.limit, 25);
    ok(all.json.liveCount >= 1, 'liveCount');
    const id = await adminReq('GET', '/visitors?period=30&status=identified&q=Awa&page=1&limit=25', { cookie: sessionCookie });
    eq(id.json.total, 1);
    const visitor = id.json.items[0];
    eq(visitor.id, visitorId);
    eq(visitor.name, 'Awa Dossou');
    eq(visitor.email, 'awa.dossou@example.com');
    eq(visitor.company, 'Studio Test');
    eq(visitor.city, 'Cotonou');
    eq(visitor.country, 'Bénin');
    eq(visitor.device, 'Ordinateur');
    eq(visitor.source, 'Google');
    eq(visitor.visitsCount, 2);
    eq(visitor.pageviewsCount, 3);
    eq(visitor.isLive, true);
    const none = await adminReq('GET', '/visitors?period=7&status=identified&q=personne', { cookie: sessionCookie });
    eq(none.json.total, 0);
    const anon = await adminReq('GET', '/visitors?period=7&status=anonymous', { cookie: sessionCookie });
    eq(anon.json.total, 0);
  });

  await check('la fiche visiteur détaille visites, pages vues, événements et messages', async () => {
    const res = await adminReq('GET', `/visitors/${visitorId}`, { cookie: sessionCookie });
    eq(res.status, 200);
    const detail = res.json;
    eq(detail.visits.length, 2);
    const visit = detail.visits.find((item) => item.id === visitId);
    ok(visit, 'visite principale');
    eq(visit.landingPage, '/');
    eq(visit.exitPage, '/chantiers/kamgoko-intelligence-artificielle');
    eq(visit.pageviews.length, 2);
    eq(visit.pageviews[0].id, firstPageviewId);
    eq(visit.pageviews[1].id, secondPageviewId);
    eq(visit.device, 'Ordinateur');
    eq(visit.browser, 'Chrome');
    eq(detail.events.length, 1);
    eq(detail.events[0].type, 'cv_download');
    eq(detail.events[0].label, 'CV Enock');
    eq(detail.messages.length, 3);
    eq(detail.note, '');
    const missing = await adminReq('GET', `/visitors/${randomUUID()}`, { cookie: sessionCookie });
    eq(missing.status, 404);
  });

  await check('la note privée du visiteur est enregistrée et validée', async () => {
    const save = await adminReq('PATCH', `/visitors/${visitorId}`, { cookie: sessionCookie, body: { note: 'Contact chaleureux, relancer jeudi.' } });
    eq(save.status, 200);
    eq(save.json.note, 'Contact chaleureux, relancer jeudi.');
    const detail = await adminReq('GET', `/visitors/${visitorId}`, { cookie: sessionCookie });
    eq(detail.json.note, 'Contact chaleureux, relancer jeudi.');
    const tooLong = await adminReq('PATCH', `/visitors/${visitorId}`, { cookie: sessionCookie, body: { note: 'x'.repeat(1001) } });
    eq(tooLong.status, 400);
    const missing = await adminReq('PATCH', `/visitors/${randomUUID()}`, { cookie: sessionCookie, body: { note: 'x' } });
    eq(missing.status, 404);
  });

  await check('l’export CSV des visiteurs contient les données réelles', async () => {
    const res = await adminReq('GET', '/visitors/export', { cookie: sessionCookie });
    eq(res.status, 200);
    includes(res.headers.get('content-type') || '', 'text/csv');
    includes(res.headers.get('content-disposition') || '', 'attachment; filename="visiteurs-');
    includes(res.text, 'ID visiteur,Statut,Nom,Email');
    includes(res.text, 'Awa Dossou');
    includes(res.text, 'awa.dossou@example.com');
    includes(res.text, 'Studio Test');
    const lines = res.text.trim().split(/\r?\n/);
    eq(lines.length, 2, 'en-tête + 1 visiteur');
  });

  await check('la liste des messages se pagine, se filtre et se recherche', async () => {
    const page1 = await adminReq('GET', '/messages?status=all&page=1&limit=2', { cookie: sessionCookie });
    eq(page1.status, 200);
    eq(page1.json.total, 3);
    eq(page1.json.page, 1);
    eq(page1.json.limit, 2);
    eq(page1.json.items.length, 2);
    eq(page1.json.counts.all, 3);
    eq(page1.json.counts.new, 3);
    eq(page1.json.counts.archived, 0);
    const page2 = await adminReq('GET', '/messages?status=all&page=2&limit=2', { cookie: sessionCookie });
    eq(page2.json.items.length, 1);
    eq(page2.json.page, 2);
    const search = await adminReq('GET', '/messages?status=all&q=awa.dossou%40example.com', { cookie: sessionCookie });
    eq(search.json.total, 3);
    const bySubject = await adminReq('GET', '/messages?q=Int%C3%A9gration%20IA', { cookie: sessionCookie });
    eq(bySubject.json.total, 1);
    eq(bySubject.json.items[0].id, awaMessageId);
    eq(bySubject.json.items[0].visitorId, visitorId);
  });

  await check('un message se lit, change de statut et journalise les dates', async () => {
    const detail = await adminReq('GET', `/messages/${awaMessageId}`, { cookie: sessionCookie });
    eq(detail.status, 200);
    eq(detail.json.subject, 'Intégration IA');
    eq(detail.json.status, 'new');
    eq(detail.json.readAt, null);
    const read = await adminReq('PATCH', `/messages/${awaMessageId}`, { cookie: sessionCookie, body: { status: 'read' } });
    eq(read.status, 200);
    eq(read.json.status, 'read');
    ok(read.json.readAt, 'readAt renseigné');
    eq(read.json.repliedAt, null);
    const replied = await adminReq('PATCH', `/messages/${awaMessageId}`, { cookie: sessionCookie, body: { status: 'replied' } });
    eq(replied.json.status, 'replied');
    eq(replied.json.readAt, read.json.readAt);
    ok(replied.json.repliedAt, 'repliedAt renseigné');
    const archived = await adminReq('PATCH', `/messages/${awaMessageId}`, { cookie: sessionCookie, body: { status: 'archived' } });
    eq(archived.json.status, 'archived');
    const reset = await adminReq('PATCH', `/messages/${awaMessageId}`, { cookie: sessionCookie, body: { status: 'new' } });
    eq(reset.json.status, 'new');
    eq(reset.json.readAt, null);
    eq(reset.json.repliedAt, null);
    const badStatus = await adminReq('PATCH', `/messages/${awaMessageId}`, { cookie: sessionCookie, body: { status: 'bogus' } });
    eq(badStatus.status, 400);
    const missing = await adminReq('GET', '/messages/999999', { cookie: sessionCookie });
    eq(missing.status, 404);
    const badId = await adminReq('GET', '/messages/abc', { cookie: sessionCookie });
    eq(badId.status, 400);
  });

  await check('l’export CSV des messages contient les demandes et échappe correctement', async () => {
    const res = await adminReq('GET', '/messages/export', { cookie: sessionCookie });
    eq(res.status, 200);
    includes(res.headers.get('content-type') || '', 'text/csv');
    includes(res.headers.get('content-disposition') || '', 'attachment; filename="messages-');
    includes(res.text, 'ID,Statut,Nom,Email,Entreprise,Sujet,Message,Reçu le,Lu le,Répondu le');
    includes(res.text, 'Awa Dossou');
    includes(res.text, 'awa.dossou@example.com');
    eq(res.text.trim().split(/\r?\n/).length, 4, 'en-tête + 3 messages');
  });

  await check('la suppression d’un message est définitive et le visiteur est conservé', async () => {
    const first = await adminReq('DELETE', `/messages/${firstMessageId}`, { cookie: sessionCookie });
    eq(first.status, 204);
    const gone = await adminReq('GET', `/messages/${firstMessageId}`, { cookie: sessionCookie });
    eq(gone.status, 404);
    const again = await adminReq('DELETE', `/messages/${firstMessageId}`, { cookie: sessionCookie });
    eq(again.status, 404);
    const list = await adminReq('GET', '/messages?status=all', { cookie: sessionCookie });
    eq(list.json.total, 2);
    const detail = await adminReq('GET', `/visitors/${visitorId}`, { cookie: sessionCookie });
    eq(detail.status, 200);
    eq(detail.json.messages.length, 2);
  });
  // =====================================================================
  group('6. Contenu éditable : réglages et CRUD de chaque entité');
  // =====================================================================

  let contentPayload = null;
  const loadAdminContent = async () => {
    const res = await adminReq('GET', '/content', { cookie: sessionCookie });
    eq(res.status, 200);
    return res.json;
  };

  await check('GET /api/admin/content retourne tout le contenu (y compris non publié)', async () => {
    contentPayload = await loadAdminContent();
    eq(contentPayload.experiences.length, 3);
    eq(contentPayload.projects.length, 4);
    eq(contentPayload.skills.length, 5);
    eq(contentPayload.educations.length, 2);
    eq(contentPayload.settings.email, 'mignanwandeenockjunior@gmail.com');
  });

  await check('PATCH /api/admin/settings met à jour le site public et valide les données', async () => {
    const original = contentPayload.settings;
    const updated = await adminReq('PATCH', '/settings', { cookie: sessionCookie, body: { ...original, availability: 'Disponible — test API' } });
    eq(updated.status, 200);
    eq(updated.json.availability, 'Disponible — test API');
    const pub = await req('GET', '/api/content');
    eq(pub.json.settings.availability, 'Disponible — test API');
    const invalid = await adminReq('PATCH', '/settings', { cookie: sessionCookie, body: { ...original, email: 'pas-un-email' } });
    eq(invalid.status, 400);
    const incomplete = await adminReq('PATCH', '/settings', { cookie: sessionCookie, body: { name: 'Seul' } });
    eq(incomplete.status, 400);
    const restore = await adminReq('PATCH', '/settings', { cookie: sessionCookie, body: original });
    eq(restore.status, 200);
    eq(restore.json.availability, original.availability);
  });

  await check('Expériences : création, modification, réordonnancement, validation et suppression', async () => {
    const base = { role: 'Testeur QA', company: 'Studio Test', period: 'Décembre 2026', location: 'Cotonou', summary: 'Poste de test.', bullets: ['Mission A', 'Mission B'], tags: ['Test'], current: false };
    const created = await adminReq('POST', '/experiences', { cookie: sessionCookie, body: base });
    eq(created.status, 201);
    const exp = created.json;
    ok(Number.isInteger(exp.id), 'id');
    eq(exp.role, 'Testeur QA');
    eq(exp.sortOrder, 4);
    const current = await loadAdminContent();
    eq(current.experiences.length, 4);
    const patched = await adminReq('PATCH', `/experiences/${exp.id}`, { cookie: sessionCookie, body: { ...base, role: 'Testeur QA Senior', bullets: ['Mission A', 'Mission B', 'Mission C'] } });
    eq(patched.status, 200);
    eq(patched.json.role, 'Testeur QA Senior');
    eq(patched.json.bullets.length, 3);
    const ids = [exp.id, ...current.experiences.filter((item) => item.id !== exp.id).map((item) => item.id)];
    const reorder = await adminReq('POST', '/experiences/reorder', { cookie: sessionCookie, body: { ids } });
    eq(reorder.status, 200);
    eq(reorder.json.ok, true);
    const after = await loadAdminContent();
    eq(after.experiences[0].id, exp.id);
    const badReorder = await adminReq('POST', '/experiences/reorder', { cookie: sessionCookie, body: { ids: [exp.id] } });
    eq(badReorder.status, 400);
    const invalid = await adminReq('POST', '/experiences', { cookie: sessionCookie, body: { role: 'x', company: '', period: '' } });
    eq(invalid.status, 400);
    const removed = await adminReq('DELETE', `/experiences/${exp.id}`, { cookie: sessionCookie });
    eq(removed.status, 204);
    const missing = await adminReq('PATCH', `/experiences/${exp.id}`, { cookie: sessionCookie, body: base });
    eq(missing.status, 404);
    const final = await loadAdminContent();
    eq(final.experiences.length, 3);
  });

  await check('Chantiers : slug auto, conflit 409, publication, réordonnancement et suppression', async () => {
    const minimal = { title: 'Projet QA', summary: 'Un chantier de test complet et publiable.', details: [], tags: [], cover: 'flame', featured: false, published: false };
    const created = await adminReq('POST', '/projects', { cookie: sessionCookie, body: minimal });
    eq(created.status, 201);
    const project = created.json;
    eq(project.slug, 'projet-qa');
    eq(project.cover, 'flame');
    eq(project.published, false);
    eq(project.featured, false);
    let pub = await req('GET', '/api/content');
    eq(pub.json.projects.length, 4, 'brouillon absent du site public');
    ok(!pub.json.projects.some((item) => item.slug === 'projet-qa'), 'brouillon masqué');
    let adminContent = await loadAdminContent();
    eq(adminContent.projects.length, 5);
    const duplicate = await adminReq('POST', '/projects', { cookie: sessionCookie, body: { ...minimal, slug: 'projet-qa' } });
    eq(duplicate.status, 409);
    const invalidSlug = await adminReq('POST', '/projects', { cookie: sessionCookie, body: { ...minimal, slug: 'Slug Invalide!' } });
    eq(invalidSlug.status, 400);
    const invalidCover = await adminReq('POST', '/projects', { cookie: sessionCookie, body: { ...minimal, title: 'Autre', cover: 'rose' } });
    eq(invalidCover.status, 400);
    const patched = await adminReq('PATCH', `/projects/${project.id}`, {
      cookie: sessionCookie,
      body: { ...minimal, title: 'Projet QA publié', summary: 'Un chantier de test désormais publié.', cover: 'cobalt', featured: true, published: true, details: ['Livrable 1', 'Livrable 2'], tags: ['QA', 'Test'], year: '2026', category: 'Test' },
    });
    eq(patched.status, 200);
    eq(patched.json.title, 'Projet QA publié');
    eq(patched.json.published, true);
    eq(patched.json.featured, true);
    eq(patched.json.cover, 'cobalt');
    eq(patched.json.details.length, 2);
    pub = await req('GET', '/api/content');
    eq(pub.json.projects.length, 5);
    ok(pub.json.projects.some((item) => item.slug === 'projet-qa' && item.featured), 'projet publié visible');
    const sitemap = await req('GET', '/sitemap.xml');
    includes(sitemap.text, '/chantiers/projet-qa</loc>');
    const html = await (await fetch(`${BASE}/chantiers/projet-qa`, { headers: { Accept: 'text/html' } })).text();
    includes(html, '<title>Projet QA publié — Enock J. Mignanwande</title>');
    const ids = [project.id, ...adminContent.projects.filter((item) => item.id !== project.id).map((item) => item.id)];
    const reorder = await adminReq('POST', '/projects/reorder', { cookie: sessionCookie, body: { ids } });
    eq(reorder.status, 200);
    adminContent = await loadAdminContent();
    eq(adminContent.projects[0].id, project.id);
    const badReorder = await adminReq('POST', '/projects/reorder', { cookie: sessionCookie, body: { ids: ids.slice(1) } });
    eq(badReorder.status, 400);
    const removed = await adminReq('DELETE', `/projects/${project.id}`, { cookie: sessionCookie });
    eq(removed.status, 204);
    pub = await req('GET', '/api/content');
    eq(pub.json.projects.length, 4);
    const missing = await adminReq('PATCH', `/projects/${project.id}`, { cookie: sessionCookie, body: minimal });
    eq(missing.status, 404);
  });

  await check('Compétences : création, modification, réordonnancement et suppression', async () => {
    const created = await adminReq('POST', '/skills', { cookie: sessionCookie, body: { name: 'Compétence QA', category: 'Test', description: 'Description de test.' } });
    eq(created.status, 201);
    const skill = created.json;
    eq(skill.name, 'Compétence QA');
    const patched = await adminReq('PATCH', `/skills/${skill.id}`, { cookie: sessionCookie, body: { name: 'Compétence QA+', category: 'Test', description: 'Description mise à jour.' } });
    eq(patched.status, 200);
    eq(patched.json.name, 'Compétence QA+');
    let adminContent = await loadAdminContent();
    const ids = [skill.id, ...adminContent.skills.filter((item) => item.id !== skill.id).map((item) => item.id)];
    const reorder = await adminReq('POST', '/skills/reorder', { cookie: sessionCookie, body: { ids } });
    eq(reorder.status, 200);
    adminContent = await loadAdminContent();
    eq(adminContent.skills[0].id, skill.id);
    const badReorder = await adminReq('POST', '/skills/reorder', { cookie: sessionCookie, body: { ids: [skill.id, 999999] } });
    eq(badReorder.status, 400);
    const invalid = await adminReq('POST', '/skills', { cookie: sessionCookie, body: { name: 'x' } });
    eq(invalid.status, 400);
    const removed = await adminReq('DELETE', `/skills/${skill.id}`, { cookie: sessionCookie });
    eq(removed.status, 204);
    const unknown = await adminReq('DELETE', `/skills/${skill.id}`, { cookie: sessionCookie });
    eq(unknown.status, 404);
    adminContent = await loadAdminContent();
    eq(adminContent.skills.length, 5);
  });

  await check('Formations : création, modification, réordonnancement et suppression', async () => {
    const created = await adminReq('POST', '/educations', { cookie: sessionCookie, body: { degree: 'Diplôme QA', school: 'École QA', location: 'Cotonou', period: '2026', description: 'Formation de test.' } });
    eq(created.status, 201);
    const edu = created.json;
    eq(edu.degree, 'Diplôme QA');
    const patched = await adminReq('PATCH', `/educations/${edu.id}`, { cookie: sessionCookie, body: { degree: 'Diplôme QA validé', school: 'École QA', location: 'Cotonou', period: '2026', description: 'Formation de test.' } });
    eq(patched.status, 200);
    eq(patched.json.degree, 'Diplôme QA validé');
    let adminContent = await loadAdminContent();
    const ids = [edu.id, ...adminContent.educations.filter((item) => item.id !== edu.id).map((item) => item.id)];
    const reorder = await adminReq('POST', '/educations/reorder', { cookie: sessionCookie, body: { ids } });
    eq(reorder.status, 200);
    adminContent = await loadAdminContent();
    eq(adminContent.educations[0].id, edu.id);
    const badReorder = await adminReq('POST', '/educations/reorder', { cookie: sessionCookie, body: { ids: [] } });
    eq(badReorder.status, 400);
    const invalid = await adminReq('POST', '/educations', { cookie: sessionCookie, body: { degree: 'A', school: '' } });
    eq(invalid.status, 400);
    const removed = await adminReq('DELETE', `/educations/${edu.id}`, { cookie: sessionCookie });
    eq(removed.status, 204);
    const unknown = await adminReq('PATCH', `/educations/${edu.id}`, { cookie: sessionCookie, body: { degree: 'X', school: 'Y' } });
    eq(unknown.status, 404);
    adminContent = await loadAdminContent();
    eq(adminContent.educations.length, 2);
    eq(adminContent.settings.name, 'Enock J. Mignanwande');
  });

  // =====================================================================
  group('7. Purge des données, suppression visiteur et confidentialité');
  // =====================================================================

  await check('la purge supprime réellement les visites, pages vues et événements anciens', async () => {
    const staleVisitor = randomUUID();
    const staleSession = await req('POST', '/api/track/session', { body: { visitorId: staleVisitor, path: '/', title: 'Ancien', referrer: '', screen: '', language: '', timezone: 'Africa/Porto-Novo' } });
    eq(staleSession.status, 200);
    eq(staleSession.json.tracked, true);
    const staleVisit = staleSession.json.visitId;
    const staleEvent = await req('POST', '/api/track/event', { body: { visitorId: staleVisitor, visitId: staleVisit, type: 'email_click', label: 'Contact', path: '/' } });
    eq(staleEvent.status, 204);

    const auditDb = new DatabaseSync(DB_PATH);
    auditDb.exec('PRAGMA busy_timeout = 4000');
    const old = '2020-01-01T00:00:00.000Z';
    auditDb.prepare('UPDATE visits SET started_at = ?, last_seen = ? WHERE id = ?').run(old, old, staleVisit);
    auditDb.prepare('UPDATE pageviews SET created_at = ? WHERE visit_id = ?').run(old, staleVisit);
    auditDb.prepare('UPDATE events SET created_at = ? WHERE visitor_id = ?').run(old, staleVisitor);
    const stalePageviews = auditDb.prepare('SELECT COUNT(*) AS c FROM pageviews WHERE visit_id = ?').get(staleVisit).c;
    auditDb.close();
    eq(stalePageviews, 1);

    const badPurge = await adminReq('POST', '/maintenance/purge', { cookie: sessionCookie, body: { days: 0 } });
    eq(badPurge.status, 400);
    const purge = await adminReq('POST', '/maintenance/purge', { cookie: sessionCookie, body: { days: 30 } });
    eq(purge.status, 200);
    eq(purge.json.ok, true);
    eq(purge.json.days, 30);
    eq(purge.json.deleted.visits, 1);
    eq(purge.json.deleted.pageviews, 1);
    eq(purge.json.deleted.events, 1);
    eq(purge.json.deleted.visitors, 1);

    const gone = await adminReq('GET', `/visitors/${staleVisitor}`, { cookie: sessionCookie });
    eq(gone.status, 404);
    const kept = await adminReq('GET', `/visitors/${visitorId}`, { cookie: sessionCookie });
    eq(kept.status, 200);
    eq(kept.json.visits.length, 2, 'les visites récentes sont conservées');
    eq(kept.json.messages.length, 2);
  });

  await check('la suppression manuelle d’un visiteur efface sa fiche et son historique', async () => {
    const disposable = randomUUID();
    const session = await req('POST', '/api/track/session', { body: { visitorId: disposable, path: '/', title: 'Jetable', referrer: '', screen: '', language: '', timezone: 'Africa/Porto-Novo' } });
    eq(session.status, 200);
    const del = await adminReq('DELETE', `/visitors/${disposable}`, { cookie: sessionCookie });
    eq(del.status, 204);
    const gone = await adminReq('GET', `/visitors/${disposable}`, { cookie: sessionCookie });
    eq(gone.status, 404);
    const again = await adminReq('DELETE', `/visitors/${disposable}`, { cookie: sessionCookie });
    eq(again.status, 404);
  });

  await check('aucune adresse IP n’est stockée en clair et les empreintes sont hachées', async () => {
    const auditDb = new DatabaseSync(DB_PATH);
    auditDb.exec('PRAGMA busy_timeout = 4000');
    const hashes = auditDb.prepare('SELECT ip_hash FROM visits').all().map((row) => row.ip_hash);
    ok(hashes.length >= 2, 'visites présentes');
    ok(hashes.every((value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)), 'empreintes HMAC-SHA256 (64 hex)');
    ok(hashes.every((value) => !value.includes('127.0.0.1') && !value.includes('203.0.113')), 'aucune IP en clair');
    const visitorCols = auditDb.prepare("SELECT name FROM pragma_table_info('visitors')").all().map((row) => row.name);
    const visitCols = auditDb.prepare("SELECT name FROM pragma_table_info('visits')").all().map((row) => row.name);
    ok(!visitorCols.some((name) => /ip/i.test(name)), 'pas de colonne IP sur visitors');
    ok(!visitCols.some((name) => /^ip$|ip_address/i.test(name)), 'pas de colonne IP brute sur visits');
    const userAgents = auditDb.prepare('SELECT user_agent FROM visits').all().map((row) => row.user_agent);
    ok(userAgents.some((value) => value.includes('Chrome/142')), 'user-agent technique conservé pour la détection de bots');
    auditDb.close();
  });

  // =====================================================================
  group('8. Robustesse diverse');
  // =====================================================================

  await check('un JSON malformé renvoie 400 avec un message clair', async () => {
    const res = await req('POST', '/api/contact', { rawBody: '{"name": "Awa", ' });
    eq(res.status, 400);
    includes(res.json.error, 'JSON');
  });

  await check('un corps trop volumineux est refusé (413)', async () => {
    const res = await req('POST', '/api/track/session', { rawBody: JSON.stringify({ path: '/', title: 'x'.repeat(140000) }) });
    eq(res.status, 413);
  });

  await check('une route admin inconnue renvoie 404 en JSON pour une session valide', async () => {
    const res = await adminReq('GET', '/inexistant', { cookie: sessionCookie });
    eq(res.status, 404);
    includes(res.json.error, 'introuvable');
  });

  await check('les en-têtes de sécurité s’appliquent aussi aux réponses API', async () => {
    const res = await req('GET', '/api/content');
    eq(res.headers.get('x-content-type-options'), 'nosniff');
    eq(res.headers.get('cache-control'), 'no-store');
  });

  console.log(`\n${passed} test(s) réussi(s), ${failed} échec(s).`);
  if (failed > 0) {
    console.log(failures.map((line) => ` - ${line}`).join('\n'));
    process.exitCode = 1;
  }
} catch (error) {
  console.error('\nERREUR FATALE pendant les tests :', error);
  console.error(serverLog);
  process.exitCode = 1;
} finally {
  cleanup();
}