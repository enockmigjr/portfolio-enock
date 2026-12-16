// Tests end-to-end (navigateur réel) — portfolio Enock J. Mignanwande (BIG 2027)
// Prérequis : `npm run build`. Lance un serveur isolé (base temporaire, port 3198) et Chromium headless.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const PORT = Number(process.env.TEST_E2E_PORT || 3198);
const BASE = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(os.tmpdir(), `emj-e2e-test-${Date.now()}-${process.pid}.db`);
const SHOTS = path.join(os.tmpdir(), 'emj-e2e-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const ADMIN_EMAIL = 'admin@e2e.local';
const ADMIN_PASSWORD = 'E2eAdmin!2027';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Users/user/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!executablePath) {
  console.error('Aucun navigateur Chromium/Chrome trouvé. Définissez CHROME_PATH puis relancez.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const failures = [];

function fmt(value) {
  return typeof value === 'string' ? `"${value.slice(0, 260).replace(/\s+/g, ' ')}"` : JSON.stringify(value)?.slice(0, 260);
}
function eq(actual, expected, label = '') {
  if (actual !== expected) throw new Error(`${label ? label + ' — ' : ''}attendu ${fmt(expected)}, obtenu ${fmt(actual)}`);
}
function ok(value, label = 'condition') {
  if (!value) throw new Error(`${label} fausse`);
}
function includes(haystack, needle, label = '') {
  if (!String(haystack).includes(needle)) {
    throw new Error(`${label ? label + ' — ' : ''}${fmt(needle)} introuvable dans ${fmt(String(haystack).slice(0, 400))}`);
  }
}
function group(title) {
  console.log(`\n# ${title}`);
}
async function step(name, fn) {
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

// ---------- Serveur isolé ----------
const distEntry = path.join(ROOT, 'dist-server', 'index.js');
if (!fs.existsSync(distEntry)) {
  console.error('dist-server/index.js introuvable : lancez « npm run build » avant les tests.');
  process.exit(1);
}
for (const suffix of ['', '-wal', '-shm', '-journal']) fs.rmSync(DB_PATH + suffix, { force: true });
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
    ANALYTICS_SALT: 'sel-de-test-e2e-2027',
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

try {
  await waitForServer();
} catch (error) {
  console.error(error.message);
  cleanup();
  process.exit(1);
}

const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-blink-features=AutomationControlled'] });
process.on('exit', () => { try { browser.process()?.kill(); } catch { /* ignoré */ } });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  userAgent: UA,
  locale: 'fr-FR',
  timezoneId: 'Africa/Porto-Novo',
  acceptDownloads: true,
});
const page = await context.newPage();
let pageErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') pageErrors.push(`[console] ${msg.text()}`);
});
page.on('pageerror', (err) => pageErrors.push(`[pageerror] ${err.message}`));
page.on('response', (res) => {
  if (res.status() >= 400 && !res.url().includes('/api/admin/me')) pageErrors.push(`[http ${res.status()}] ${res.request().method()} ${res.url()}`);
});
const clearErrors = () => { pageErrors = []; };
const shot = async (name, fullPage = false) => {
  try { await page.screenshot({ path: path.join(SHOTS, name), fullPage }); } catch { /* capture facultative */ }
};
const waitToast = async () => {
  await page.waitForSelector('.adm-toast', { timeout: 8000 });
  return (await page.locator('.adm-toast').last().innerText()).replace(/\s+/g, ' ').trim();
};
const adminApi = async (urlPath, options = {}) => {
  const res = await context.request.fetch(`${BASE}/api/admin${urlPath}`, {
    ...options,
    headers: { 'X-Requested-With': 'emj-admin', ...(options.headers || {}) },
  });
  let json = null;
  try { json = await res.json(); } catch { /* 204 */ }
  return { status: res.status(), json };
};

// État partagé
let visitorDbId = '';
let messageCountBefore = 0;
let visitorSearchTerm = 'Awa';

// =====================================================================
group('1. Site public — accueil, CV, SEO et navigation');
// =====================================================================

await step('l’accueil se charge sans erreur, avec le nom, le titre et toutes les sections', async () => {
  clearErrors();
  const res = await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  eq(res.status(), 200);
  await page.waitForSelector('#hero-title', { timeout: 12000 });
  await page.waitForTimeout(2600);
  const h1 = (await page.locator('h1').first().innerText()).replace(/\s+/g, ' ');
  ok(h1.length > 3, 'titre h1 présent');
  const title = await page.title();
  includes(title, 'Enock J. Mignanwande');
  includes(title, 'BIG 2027');
  const sections = await page.evaluate(() => ['profil', 'expertise', 'parcours', 'chantiers', 'big-2027', 'faq', 'contact'].map((id) => Boolean(document.getElementById(id))));
  ok(sections.every(Boolean), `sections présentes (${sections.join(', ')})`);
  const body = await page.evaluate(() => document.body.innerText);
  for (const needle of ['Développeur Web et Bureau', 'Kamgoko', 'Intside', 'ESGIS Bénin', 'Martin Luther King', 'Français', 'mignanwandeenockjunior@gmail.com', '+229 01 67 39 12 24', 'BIG 2027', 'Cotonou']) {
    includes(body, needle, 'contenu CV');
  }
  const metaCanonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  eq(metaCanonical, `${BASE}/`);
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
  eq(ogImage, `${BASE}/og-image.png`);
});

await step('aucun débordement horizontal ni erreur console sur l’accueil desktop', async () => {
  const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  eq(dims.sw, dims.cw, 'scrollWidth = clientWidth');
  eq(JSON.stringify(pageErrors), '[]', 'erreurs navigateur');
});

await step('la section BIG 2027 affiche le statut du chapitre (sans décompte) et la FAQ est interactive', async () => {
  const info = await page.evaluate(() => ({
    status: document.querySelector('.big__status')?.innerText?.replace(/\s+/g, ' ').trim() || '',
    countdown: Boolean(document.querySelector('.big__countdown, .big__cell, .big__unit, [data-countdown]')),
    faqItems: document.querySelectorAll('#faq .faq__item').length,
    faqOpen: document.querySelectorAll('#faq .faq__item[open]').length,
    contactIndex: document.querySelector('#contact .section-head__index')?.textContent?.trim(),
    navFaq: Boolean(document.querySelector('.desktop-nav a[href="/#faq"], .desktop-nav a[href="#faq"]')),
  }));
  ok(info.status.length > 8 && /2027/.test(info.status), `statut BIG 2027 : ${info.status}`);
  eq(info.countdown, false, 'aucun compte à rebours affiché');
  eq(info.faqItems, 6, 'six questions fréquentes');
  eq(info.faqOpen, 1, 'première question ouverte par défaut');
  eq(info.contactIndex, '(07)', 'index de la section Contact');
  ok(info.navFaq, 'lien FAQ dans la navigation');
  const second = page.locator('#faq .faq__item').nth(1);
  await second.locator('summary').click();
  eq(await second.evaluate((el) => el.open), true, 'seconde question dépliable');
  const answer = (await second.locator('.faq__answer').innerText()).replace(/\s+/g, ' ').trim();
  ok(answer.length > 30, 'réponse FAQ lisible');
  await second.locator('summary').click();
  eq(await second.evaluate((el) => el.open), false, 'seconde question repliable');
});

await step('les pages llms.txt, llms-full.txt et le JSON-LD FAQPage sont servis', async () => {
  const short = await context.request.get(`${BASE}/llms.txt`);
  eq(short.status(), 200);
  includes(await short.text(), '# Enock J. Mignanwande');
  const full = await context.request.get(`${BASE}/llms-full.txt`);
  eq(full.status(), 200);
  includes(await full.text(), '## Questions fréquentes');
  const ld = await page.evaluate(() => Array.from(document.querySelectorAll('script[type="application/ld+json"]')).flatMap((s) => JSON.parse(s.textContent)['@graph'] || []).map((n) => n['@type']));
  for (const type of ['Person', 'WebSite', 'ProfilePage', 'FAQPage']) ok(ld.includes(type), `JSON-LD ${type}`);
});

await step('le CV PDF est accessible depuis le site', async () => {
  const resp = await context.request.get(`${BASE}/cv/CV_Enock_Mignanwande.pdf`);
  eq(resp.status(), 200);
  includes(resp.headers()['content-type'] || '', 'application/pdf');
  ok((await resp.body()).length > 50000, 'taille du PDF');
});

await step('les 4 chantiers publiés s’ouvrent avec le bon titre et le bon h1', async () => {
  const content = await (await context.request.get(`${BASE}/api/content`)).json();
  eq(content.projects.length, 4);
  for (const project of content.projects) {
    const p = await context.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const resp = await p.goto(`${BASE}/chantiers/${project.slug}`, { waitUntil: 'domcontentloaded' });
    eq(resp.status(), 200, project.slug);
    await p.waitForSelector('.case__title', { timeout: 10000 });
    const h1 = (await p.locator('h1').first().innerText()).trim();
    eq(h1, project.title, 'h1 du chantier');
    includes(await p.title(), project.title, 'title du chantier');
    eq(errs.length, 0, `erreurs JS sur ${project.slug}`);
    await p.close();
  }
});

await step('un slug inconnu affiche la page 404', async () => {
  const res = await page.goto(`${BASE}/chantiers/slug-inexistant-e2e`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.notfound__title', { timeout: 10000 });
  const text = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
  includes(text.toLowerCase(), '404');
  const robots = await page.locator('meta[name="robots"]').getAttribute('content');
  includes(robots, 'noindex');
  ok(res.status() === 200 || res.status() === 404, 'statut soft-404 ou 404');
});

// =====================================================================
group('2. Mobile — mise en page et menu');
// =====================================================================

const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent: UA,
  locale: 'fr-FR',
  timezoneId: 'Africa/Porto-Novo',
  hasTouch: true,
  isMobile: true,
});
const mobile = await mobileContext.newPage();
const mobileErrors = [];
mobile.on('pageerror', (e) => mobileErrors.push(e.message));

await step('l’accueil mobile n’a pas de débordement horizontal', async () => {
  await mobile.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await mobile.waitForSelector('#hero-title', { timeout: 12000 });
  await mobile.waitForTimeout(2200);
  const dims = await mobile.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  eq(dims.sw, dims.cw, 'scrollWidth = clientWidth');
});

await step('le menu mobile ne déborde pas horizontalement, même sur petit écran', async () => {
  for (const width of [390, 320]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 740 },
      userAgent: UA,
      locale: 'fr-FR',
      timezoneId: 'Africa/Porto-Novo',
      hasTouch: true,
      isMobile: true,
    });
    await ctx.route('**/api/track/**', (route) => route.abort());
    const small = await ctx.newPage();
    await small.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await small.waitForSelector('#hero-title', { timeout: 12000 });
    await small.waitForTimeout(1800);
    await small.tap('.nav-toggle');
    await small.waitForTimeout(800);
    const dims = await small.evaluate(() => {
      const menu = document.querySelector('.mobile-menu');
      const links = Array.from(document.querySelectorAll('.mobile-menu__link')).map((el) => el.getBoundingClientRect());
      return {
        menuSW: menu.scrollWidth,
        menuCW: menu.clientWidth,
        docSW: document.documentElement.scrollWidth,
        docCW: document.documentElement.clientWidth,
        maxRight: Math.max(...links.map((rect) => Math.round(rect.right))),
        minLeft: Math.min(...links.map((rect) => Math.round(rect.left))),
        viewport: window.innerWidth,
      };
    });
    ok(dims.menuSW <= dims.menuCW, `menu sans débordement à ${width}px (${dims.menuSW} ≤ ${dims.menuCW})`);
    eq(dims.docSW, dims.docCW, `page sans débordement à ${width}px`);
    ok(dims.maxRight <= dims.viewport && dims.minLeft >= 0, `liens du menu dans l’écran à ${width}px (${dims.minLeft}–${dims.maxRight})`);
    await ctx.close();
  }
});

await step('le menu mobile s’ouvre, navigue vers Expertise et se ferme', async () => {
  await mobile.tap('.nav-toggle');
  await mobile.waitForTimeout(600);
  eq(await mobile.locator('.nav-toggle').getAttribute('aria-expanded'), 'true');
  const expLink = mobile.locator('.mobile-menu a[href="/#expertise"], .mobile-menu a[href="#expertise"]').first();
  ok((await expLink.count()) > 0, 'lien Expertise dans le menu');
  await expLink.tap();
  await mobile.waitForTimeout(1400);
  eq(await mobile.locator('.nav-toggle').getAttribute('aria-expanded'), 'false');
  const top = await mobile.evaluate(() => Math.round(document.getElementById('expertise').getBoundingClientRect().top));
  ok(top >= 0 && top < 220, `section Expertise visible après navigation (top ${top})`);
  eq(JSON.stringify(mobileErrors), '[]', 'erreurs JS mobile');
});
await mobileContext.close();

// =====================================================================
group('3. Formulaire de contact et identification du visiteur');
// =====================================================================

await step('le formulaire signale les champs vides puis invalides', async () => {
  clearErrors();
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hero-title', { timeout: 12000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(900);
  await page.click('.contact-form button[type="submit"]');
  await page.waitForTimeout(400);
  const empty = await page.locator('.contact-form .form-error').allInnerTexts();
  eq(empty.length, 3, 'trois champs obligatoires en erreur');
  await page.fill('#contact-name', 'Awa E2E');
  await page.fill('#contact-email', 'pas-un-email');
  await page.fill('#contact-message', 'Court');
  await page.click('.contact-form button[type="submit"]');
  await page.waitForTimeout(400);
  const errors = (await page.locator('.contact-form .form-error').allInnerTexts()).join(' | ');
  includes(errors.toLowerCase(), 'e-mail');
  includes(errors.toLowerCase(), 'caractères');
});

await step('un message valide est envoyé et confirmé à l’écran', async () => {
  await page.waitForTimeout(500);
  clearErrors();
  await page.fill('#contact-email', 'awa.e2e@example.com');
  await page.fill('#contact-company', 'Studio E2E');
  await page.selectOption('#contact-subject', 'Application web');
  await page.fill('#contact-message', "Bonjour Enock, je souhaite échanger au sujet d'une application web de gestion pour mon studio. Merci de me recontacter cette semaine.");
  await page.click('.contact-form button[type="submit"]');
  await page.waitForSelector('.contact-success', { timeout: 15000 });
  const text = (await page.locator('.contact-success').innerText()).replace(/\s+/g, ' ');
  includes(text, 'Merci Awa');
  includes(text, 'c’est envoyé');
  includes(text, 'awa.e2e@example.com');
  await page.waitForTimeout(600);
  eq(JSON.stringify(pageErrors), '[]', 'erreurs navigateur après envoi');
});
const dismissToasts = async () => {
  const closes = page.locator('.adm-toast__close');
  const count = await closes.count();
  for (let i = count - 1; i >= 0; i -= 1) {
    try { await closes.nth(i).click({ timeout: 800 }); } catch { /* déjà fermé */ }
  }
  await page.waitForFunction(() => document.querySelectorAll('.adm-toast').length === 0, undefined, { timeout: 6000 }).catch(() => {});
};
const readToast = async (expected) => {
  await page.waitForFunction(() => document.querySelectorAll('.adm-toast').length > 0, undefined, { timeout: 9000 });
  const text = (await page.locator('.adm-toast').last().innerText()).replace(/\s+/g, ' ').trim();
  if (expected) includes(text, expected, 'toast');
  await dismissToasts();
  return text;
};

// =====================================================================
group('4. Administration — connexion et vue d’ensemble');
// =====================================================================

await step('un mauvais mot de passe est refusé avec un message clair', async () => {
  clearErrors();
  await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[name="email"]', { timeout: 12000 });
  await page.waitForTimeout(1200);
  await page.fill('input[name="email"]', ADMIN_EMAIL);
  await page.fill('input[name="password"]', 'MauvaisMotDePasse!1');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.adm-form-alert', { timeout: 10000 });
  const alert = (await page.locator('.adm-form-alert').first().innerText()).replace(/\s+/g, ' ');
  includes(alert, 'E-mail ou mot de passe incorrect');
  await dismissToasts();
});

await step('la connexion valide ouvre la vue d’ensemble avec des KPI réels', async () => {
  pageErrors = pageErrors.filter((line) => !line.includes('401'));
  await page.fill('input[name="password"]', ADMIN_PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.adm-shell', { timeout: 15000 });
  await page.waitForTimeout(2200);
  includes(page.url(), '/admin/overview');
  const kpis = await page.locator('.adm-kpi').count();
  ok(kpis >= 4, `KPI affichés (${kpis})`);
  const overview = await adminApi('/overview?days=7');
  eq(overview.status, 200);
  eq(overview.json.kpis.visitors, 2, 'visiteurs uniques (desktop + mobile)');
  ok(overview.json.kpis.sessions >= 2, 'sessions');
  eq(overview.json.kpis.messages, 1, 'messages reçus');
  ok(overview.json.live.count >= 1, 'visiteur en direct');
  ok(overview.json.sources.some((item) => item.label === 'Direct'), 'source Direct');
  ok(overview.json.devices.some((item) => item.label === 'Ordinateur'), 'appareil Ordinateur');
  const body = await page.locator('#adm-main').innerText();
  includes(body.toLowerCase(), 'visiteurs');
  includes(body.toLowerCase(), 'messages');
});

await step('les périodes d’analyse sont sélectionnables', async () => {
  const btn = page.locator('.adm-segmented[aria-label*="analyse"] button', { hasText: '90 j' }).first();
  await btn.click();
  await page.waitForTimeout(700);
  const active = await page.locator('.adm-segmented[aria-label*="analyse"] button.is-active').first().innerText();
  includes(active, '90');
});

// =====================================================================
group('5. Visiteurs — identification, fiche, note, export CSV');
// =====================================================================

await step('le visiteur identifié par le formulaire apparaît dans la liste', async () => {
  clearErrors();
  await page.goto(`${BASE}/admin/visitors`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.adm-visitors-table', { timeout: 12000 });
  await page.waitForTimeout(1200);
  const rows = await page.locator('.adm-visitors-table tbody tr').count();
  eq(rows, 2, 'deux visiteurs (mobile anonyme + Awa identifiée)');
  const tableText = (await page.locator('.adm-visitors-table tbody').innerText()).replace(/\s+/g, ' ');
  includes(tableText, 'Awa E2E');
  includes(tableText, 'awa.e2e@example.com');
  includes(tableText, 'Visiteur #');
  await page.fill('input[aria-label="Rechercher un visiteur"]', visitorSearchTerm);
  await page.waitForTimeout(1300);
  eq(await page.locator('.adm-visitors-table tbody tr').count(), 1, 'recherche « Awa »');
});

await step('la fiche visiteur détaille le parcours et permet d’enregistrer une note privée', async () => {
  await page.locator('.adm-person').first().click();
  await page.waitForSelector('.adm-drawer', { timeout: 6000 });
  await page.waitForTimeout(1200);
  const title = await page.locator('#adm-drawer-title').innerText();
  includes(title, 'Awa E2E');
  const drawerText = (await page.locator('.adm-drawer').innerText()).replace(/\s+/g, ' ');
  for (const needle of ['awa.e2e@example.com', 'Studio E2E', 'Cotonou', 'Bénin', 'Ordinateur', 'Chrome']) {
    includes(drawerText, needle, 'fiche visiteur');
  }
  const note = page.locator('.adm-drawer textarea').first();
  await note.fill('Note E2E : rappeler jeudi pour le devis.');
  await page.getByRole('button', { name: /Enregistrer la note/i }).click();
  await readToast('Note enregistrée');
  await page.waitForTimeout(500);
  const detail = await adminApi('/visitors?period=30&status=identified&q=Awa');
  eq(detail.json.total, 1);
  visitorDbId = detail.json.items[0].id;
  const full = await adminApi(`/visitors/${visitorDbId}`);
  eq(full.json.note, 'Note E2E : rappeler jeudi pour le devis.');
  ok(full.json.visits.length >= 1, 'visite enregistrée');
  ok(full.json.messages.length === 1, 'message rattaché');
  await page.locator('.adm-drawer button[aria-label="Fermer la fiche visiteur"]').click();
  await page.waitForTimeout(600);
});

await step('l’export CSV des visiteurs est téléchargé avec les vraies données', async () => {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: /Exporter CSV/i }).first().click(),
  ]);
  const filename = download.suggestedFilename();
  ok(/^visiteurs-\d{4}-\d{2}-\d{2}\.csv$/.test(filename), `nom du fichier (${filename})`);
  const target = path.join(SHOTS, filename);
  await download.saveAs(target);
  const csv = fs.readFileSync(target, 'utf8');
  ok(csv.charCodeAt(0) === 0xfeff, 'BOM UTF-8');
  const header = csv.split(/\r?\n/)[0];
  includes(header, 'ID visiteur');
  includes(csv, 'Awa E2E');
  includes(csv, 'awa.e2e@example.com');
  includes(csv, 'Studio E2E');
  eq(csv.trim().split(/\r?\n/).length, 3, 'en-tête + 2 visiteurs');
  await readToast();
});

await step('le filtre « Identifiés » retrouve le visiteur', async () => {
  await page.locator('.adm-segmented[aria-label*="Statut"] button', { hasText: 'Identifiés' }).first().click();
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-visitors-table tbody tr').count(), 1);
  const row = (await page.locator('.adm-visitors-table tbody tr').first().innerText()).replace(/\s+/g, ' ');
  includes(row, 'Awa E2E');
});

// =====================================================================
group('6. Messages — lecture, statuts, export CSV, suppression');
// =====================================================================

await step('le message reçu apparaît dans la boîte de réception', async () => {
  await page.goto(`${BASE}/admin/messages`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.adm-msg-list', { timeout: 12000 });
  await page.waitForTimeout(1200);
  eq(await page.locator('.adm-msg-item').count(), 1, 'un message');
  const item = (await page.locator('.adm-msg-item').first().innerText()).replace(/\s+/g, ' ');
  includes(item, 'Awa E2E');
  includes(item, 'Application web');
});

await step('l’ouverture marque le message comme lu et affiche son contenu', async () => {
  await page.locator('.adm-msg-item').first().click();
  await page.waitForSelector('.adm-reader', { timeout: 8000 });
  await page.waitForTimeout(1000);
  const subject = await page.locator('.adm-reader__subject').innerText();
  includes(subject, 'Application web');
  const reader = (await page.locator('.adm-reader').innerText()).replace(/\s+/g, ' ');
  includes(reader, 'Awa E2E');
  includes(reader, 'awa.e2e@example.com');
  includes(reader, 'Studio E2E');
  includes(reader, 'application web de gestion');
  const list = await adminApi('/messages?status=all');
  eq(list.json.total, 1);
  ok(list.json.items[0].status !== 'new', `statut après lecture (${list.json.items[0].status})`);
});

await step('le message passe en « répondu » puis « archivé »', async () => {
  await page.locator('.adm-reader__actions button', { hasText: 'Marquer comme répondu' }).click();
  const replied = await readToast();
  includes(replied.toLowerCase(), 'répondu');
  await page.waitForTimeout(500);
  let list = await adminApi('/messages?status=all');
  eq(list.json.items[0].status, 'replied');
  ok(Boolean(list.json.items[0].repliedAt), 'repliedAt renseigné');
  await page.locator('.adm-reader__actions button', { hasText: 'Archiver' }).click();
  const archived = await readToast();
  includes(archived.toLowerCase(), 'archivé');
  await page.waitForTimeout(700);
  list = await adminApi('/messages?status=all');
  eq(list.json.items[0].status, 'archived');
  const tabs = (await page.locator('.adm-inbox-tab').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
  includes(tabs, 'Archivés');
  includes(tabs, '1');
});

await step('l’onglet Archivés liste le message et l’export CSV le contient', async () => {
  await page.locator('.adm-inbox-tab', { hasText: 'Archivés' }).click();
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-msg-item').count(), 1);
  await page.locator('.adm-msg-item').first().click();
  await page.waitForSelector('.adm-reader', { timeout: 6000 });
  await page.waitForTimeout(500);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('button', { name: /Exporter CSV/i }).first().click(),
  ]);
  const filename = download.suggestedFilename();
  ok(/^messages-\d{4}-\d{2}-\d{2}\.csv$/.test(filename), `nom du fichier (${filename})`);
  const target = path.join(SHOTS, filename);
  await download.saveAs(target);
  const csv = fs.readFileSync(target, 'utf8');
  ok(csv.charCodeAt(0) === 0xfeff, 'BOM UTF-8');
  includes(csv.split(/\r?\n/)[0], 'ID,Statut,Nom,Email');
  includes(csv, 'Awa E2E');
  includes(csv, 'awa.e2e@example.com');
  includes(csv, 'Application web');
  eq(csv.trim().split(/\r?\n/).length, 2, 'en-tête + 1 message');
  await readToast();
});

await step('la suppression définitive passe par une confirmation', async () => {
  await page.locator('.adm-reader__actions button', { hasText: 'Supprimer' }).click();
  const dialog = page.locator('[role="dialog"]').last();
  await dialog.waitFor({ timeout: 5000 });
  await dialog.locator('.dialog__footer .adm-btn').last().click();
  await readToast();
  await page.waitForTimeout(900);
  const list = await adminApi('/messages?status=all');
  eq(list.json.total, 0, 'message supprimé');
  const drawerLess = await page.locator('.adm-msg-item').count();
  eq(drawerLess, 0, 'liste vide');
  const visitor = await adminApi(`/visitors/${visitorDbId}`);
  eq(visitor.status, 200, 'fiche visiteur conservée');
  eq(visitor.json.messages.length, 0, 'message retiré de la fiche visiteur');
});
// =====================================================================
group('7. Contenu éditable — profil, expériences, compétences');
// =====================================================================

await step('l’onglet Profil & 2027 affiche les 4 piliers BIG 2027 et les champs du profil', async () => {
  clearErrors();
  await page.goto(`${BASE}/admin/content`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#adm-pillar-title-0', { timeout: 12000 });
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-pillar-row').count(), 4, 'piliers BIG 2027');
  includes(await page.locator('#adm-pillar-title-0').inputValue(), 'Voir plus grand');
  includes(await page.locator('#adm-pillar-title-2').inputValue(), 'Cotonou');
  eq((await page.locator('#adm-pillar-title-3').inputValue()).trim(), 'Impact mesurable');
  const values = await page.locator('#adm-main input, #adm-main textarea').evaluateAll((elements) => elements.map((element) => element.value));
  ok(values.some((value) => value.includes('Enock J. Mignanwande')), 'nom complet dans le formulaire');
  ok(values.some((value) => value.includes('Développeur Web et Bureau')), 'rôle dans le formulaire');
  ok(values.some((value) => value.includes('mignanwandeenockjunior@gmail.com')), 'e-mail dans le formulaire');
});

await step('une expérience est créée via le formulaire puis retrouvée dans l’API', async () => {
  await page.locator('.adm-content-tab', { hasText: 'Expériences' }).click();
  await page.waitForSelector('.adm-edit-item', { timeout: 12000 });
  await page.waitForTimeout(600);
  eq(await page.locator('.adm-edit-item').count(), 3, 'expériences de départ');
  await page.getByRole('button', { name: /Nouvelle expérience/i }).click();
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ timeout: 6000 });
  await dlg.getByLabel(/^Poste/).fill('Développeur E2E');
  await dlg.getByLabel(/^Entreprise \/ structure/).fill('Studio E2E');
  await dlg.getByLabel(/^Période/).fill('Décembre 2026');
  await dlg.getByLabel(/^Lieu/).fill('Cotonou, Bénin');
  await dlg.getByLabel(/^Résumé du poste/).fill('Expérience de test créée par la suite end-to-end.');
  await dlg.locator('button[type="submit"]').click();
  await readToast();
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-edit-item').count(), 4, 'expérience ajoutée');
  eq(await dlg.count(), 0, 'fenêtre fermée');
  const api = await adminApi('/content');
  eq(api.json.experiences.length, 4);
  const created = api.json.experiences.find((item) => item.role === 'Développeur E2E');
  ok(created, 'expérience créée côté serveur');
  eq(created.company, 'Studio E2E');
});

await step('l’expérience peut être réordonnée puis supprimée avec confirmation', async () => {
  const row = page.locator('.adm-edit-item', { hasText: 'Développeur E2E' }).first();
  await page.waitForTimeout(400);
  await row.locator('button[aria-label^="Monter"]').first().click();
  await page.waitForTimeout(1100);
  let api = await adminApi('/content');
  const index = api.json.experiences.findIndex((item) => item.role === 'Développeur E2E');
  eq(index, 2, 'position après montée');
  await page.locator('button[aria-label^="Supprimer"][aria-label*="Développeur E2E"]').first().click();
  const dialog = page.locator('[role="dialog"]').last();
  await dialog.waitFor({ timeout: 5000 });
  await dialog.locator('.dialog__footer .adm-btn').last().click();
  await readToast('Expérience supprimée');
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-edit-item').count(), 3, 'expérience supprimée');
  api = await adminApi('/content');
  eq(api.json.experiences.length, 3);
  ok(!api.json.experiences.some((item) => item.role === 'Développeur E2E'), 'absente de l’API');
});

await step('une compétence est créée puis supprimée via l’administration', async () => {
  await page.locator('.adm-content-tab', { hasText: 'Compétences' }).click();
  await page.waitForSelector('.adm-edit-item', { timeout: 12000 });
  await page.waitForTimeout(600);
  eq(await page.locator('.adm-edit-item').count(), 5, 'compétences de départ');
  await page.getByRole('button', { name: /Nouvelle compétence/i }).click();
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ timeout: 6000 });
  await dlg.getByLabel(/^Nom de la compétence/).fill('Compétence E2E');
  await dlg.getByLabel(/^Catégorie/).fill('Test');
  await dlg.getByLabel(/^Description/).fill('Compétence de test.');
  await dlg.locator('button[type="submit"]').click();
  await readToast();
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-edit-item').count(), 6, 'compétence ajoutée');
  let api = await adminApi('/content');
  ok(api.json.skills.some((item) => item.name === 'Compétence E2E'), 'compétence créée côté serveur');
  await page.locator('button[aria-label^="Supprimer"][aria-label*="Compétence E2E"]').first().click();
  const dialog = page.locator('[role="dialog"]').last();
  await dialog.waitFor({ timeout: 5000 });
  await dialog.locator('.dialog__footer .adm-btn').last().click();
  await readToast('Compétence supprimée');
  await page.waitForTimeout(900);
  eq(await page.locator('.adm-edit-item').count(), 5, 'compétence supprimée');
  api = await adminApi('/content');
  eq(api.json.skills.length, 5);
});

await step('les formations et les chantiers par défaut sont bien listés dans l’éditeur', async () => {
  await page.locator('.adm-content-tab', { hasText: 'Formation' }).click();
  await page.waitForSelector('.adm-edit-item', { timeout: 12000 });
  await page.waitForTimeout(600);
  eq(await page.locator('.adm-edit-item').count(), 2, 'formations');
  const eduText = (await page.locator('.adm-edit-items, .adm-edit-list, #adm-main').first().innerText()).replace(/\s+/g, ' ');
  includes(eduText, 'ESGIS Bénin');
  includes(eduText, 'Martin Luther King');
  await page.locator('.adm-content-tab', { hasText: 'Chantiers' }).click();
  await page.waitForSelector('.adm-edit-item', { timeout: 12000 });
  await page.waitForTimeout(600);
  eq(await page.locator('.adm-edit-item').count(), 4, 'chantiers');
  const projectText = (await page.locator('#adm-main').innerText()).replace(/\s+/g, ' ');
  includes(projectText.toLowerCase(), 'big 2027');
});

// =====================================================================
group('8. Réglages — compte, mot de passe, sessions, purge, déconnexion');
// =====================================================================

await step('le nom du compte est modifié puis restauré, avec validation serveur', async () => {
  clearErrors();
  await page.goto(`${BASE}/admin/settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#adm-account-title', { timeout: 12000 });
  await page.waitForTimeout(900);
  const me = await adminApi('/me');
  eq(me.status, 200);
  const originalName = me.json.user.name;
  const nameInput = page.getByLabel(/^Nom affiché/);
  await nameInput.fill(`${originalName} E2E`);
  await page.getByRole('button', { name: /Enregistrer les modifications/i }).first().click();
  await readToast('Informations du compte mises à jour');
  await page.waitForTimeout(600);
  eq((await adminApi('/me')).json.user.name, `${originalName} E2E`);
  await nameInput.fill(originalName);
  await page.getByRole('button', { name: /Enregistrer les modifications/i }).first().click();
  await readToast('Informations du compte mises à jour');
  await page.waitForTimeout(600);
  eq((await adminApi('/me')).json.user.name, originalName);
});

await step('un mot de passe actuel erroné est refusé sans modifier le compte', async () => {
  await page.getByLabel(/^Mot de passe actuel/).fill('MauvaisAncien!1');
  await page.getByLabel(/^Nouveau mot de passe/).fill('NouveauMotDePasse2027');
  await page.getByLabel(/^Confirmer le nouveau mot de passe/).fill('NouveauMotDePasse2027');
  await page.getByRole('button', { name: /Modifier le mot de passe/i }).click();
  await page.waitForTimeout(1500);
  const alerts = (await page.locator('.adm-form-alert').allInnerTexts()).join(' | ').replace(/\s+/g, ' ');
  includes(alerts, 'Le mot de passe actuel est incorrect');
  await page.getByLabel(/^Mot de passe actuel/).fill('');
  await page.getByLabel(/^Nouveau mot de passe/).fill('');
  await page.getByLabel(/^Confirmer le nouveau mot de passe/).fill('');
  await page.waitForTimeout(400);
  clearErrors();
  const login = await context.request.post(`${BASE}/api/admin/login`, {
    data: { email: ADMIN_EMAIL, password: 'NouveauMotDePasse2027' },
    headers: { 'X-Requested-With': 'emj-admin', Origin: BASE },
  });
  eq(login.status(), 401, 'le mot de passe n’a pas changé');
});

await step('la révocation des autres sessions aboutit avec un message honnête', async () => {
  await page.getByRole('button', { name: /Déconnecter les autres sessions/i }).click();
  const dialog = page.locator('[role="dialog"]').last();
  await dialog.waitFor({ timeout: 5000 });
  await dialog.locator('.dialog__footer .adm-btn').last().click();
  const text = await readToast();
  includes(text.toLowerCase(), 'session');
  await page.waitForTimeout(600);
  eq((await adminApi('/me')).status, 200, 'session courante conservée');
});

await step('la purge des données de mesure anciennes est confirmée et n’efface pas les données récentes', async () => {
  const purgeInput = page.getByLabel(/Purger les données de mesure/i);
  await purgeInput.fill('30');
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Lancer la purge/i }).click();
  const dialog = page.locator('[role="dialog"]').last();
  await dialog.waitFor({ timeout: 5000 });
  await dialog.locator('.dialog__footer .adm-btn').last().click();
  const text = await readToast();
  includes(text, 'Purge terminée');
  await page.waitForTimeout(700);
  const kept = await adminApi(`/visitors/${visitorDbId}`);
  eq(kept.status, 200, 'visiteur récent conservé');
  ok(kept.json.visits.length >= 1, 'visites récentes conservées');
});

await step('la déconnexion révoque la session et ramène à l’écran de connexion', async () => {
  await page.locator('.adm-sidebar__logout').click();
  await page.waitForSelector('input[name="password"]', { timeout: 10000 });
  await page.waitForTimeout(800);
  const me = await adminApi('/me');
  eq(me.status, 401, 'session révoquée');
  includes(page.url(), '/admin');
  ok((await page.locator('.adm-login, [class*="login"]').count()) > 0, 'écran de connexion affiché');
});

await step('aucune erreur console inattendue sur le parcours public et admin', async () => {
  const unexpected = pageErrors.filter((line) => !line.includes('/api/admin/me') && !line.includes('401'));
  eq(JSON.stringify(unexpected), '[]', 'journal navigateur');
});

await context.close();
await browser.close();
cleanup();

console.log(`\n${passed} test(s) réussi(s), ${failed} échec(s). Captures : ${SHOTS}`);
if (failed > 0) {
  console.log(failures.map((line) => ` - ${line}`).join('\n'));
  process.exitCode = 1;
}