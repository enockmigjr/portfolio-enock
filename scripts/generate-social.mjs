import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { landscapeHtml, squareHtml, storyHtml } from './social-templates.mjs';

const root = process.cwd();
const outDir = path.join(root, 'public', 'social');
fs.mkdirSync(outDir, { recursive: true });

function readFont(relativePath) {
  return fs.readFileSync(path.join(root, 'node_modules', relativePath));
}

const fontCss = `
@font-face{font-family:'Archivo';src:url(data:font/woff2;base64,${readFont('@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2').toString('base64')}) format('woff2');font-weight:100 900;font-style:normal;font-display:block;}
@font-face{font-family:'Grotesk';src:url(data:font/woff2;base64,${readFont('@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2').toString('base64')}) format('woff2');font-weight:300 700;font-style:normal;font-display:block;}
@font-face{font-family:'Serif';src:url(data:font/woff2;base64,${readFont('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2').toString('base64')}) format('woff2');font-weight:400;font-style:italic;font-display:block;}
@font-face{font-family:'Mono';src:url(data:font/woff2;base64,${readFont('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2').toString('base64')}) format('woff2');font-weight:100 800;font-style:normal;font-display:block;}
`;

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Users/user/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error('Chromium introuvable. Définissez CHROME_PATH.');
  return found;
}

const specs = [
  { file: 'linkedin-1200x627.png', width: 1200, height: 627, html: landscapeHtml(fontCss), label: 'LinkedIn / Facebook / X — partage 1200×627' },
  { file: 'x-1600x900.png', width: 1600, height: 900, html: landscapeHtml(fontCss), label: 'X (Twitter) — bannière / carte 1600×900' },
  { file: 'github-1280x640.png', width: 1280, height: 640, html: landscapeHtml(fontCss), label: 'GitHub — bannière de profil 1280×640' },
  { file: 'facebook-cover-1640x856.png', width: 1640, height: 856, html: landscapeHtml(fontCss), label: 'Facebook — couverture 1640×856' },
  { file: 'instagram-1080x1080.png', width: 1080, height: 1080, html: squareHtml(fontCss), label: 'Instagram / LinkedIn — post carré 1080×1080' },
  { file: 'story-1080x1920.png', width: 1080, height: 1920, html: storyHtml(fontCss), label: 'Instagram / TikTok — story 1080×1920 (zones sûres respectées)' },
  { file: 'og-1200x630.png', width: 1200, height: 630, html: landscapeHtml(fontCss), label: 'Open Graph / partage web 1200×630 (identique à /og-image.png)' },
];

const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
const manifest = [];
try {
  for (const spec of specs) {
    const target = path.join(outDir, spec.file);
    const isOg = spec.file === 'og-1200x630.png';
    const context = await browser.newContext({ viewport: { width: spec.width, height: spec.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.setContent(spec.html, { waitUntil: 'load' });
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.fonts).map((font) => font.load()));
      await document.fonts.ready;
    });
    await page.waitForTimeout(180);
    const overflow = await page.evaluate(() => {
      const root = document.querySelector('.poster');
      return { sw: root?.scrollWidth ?? 0, cw: root?.clientWidth ?? 0, sh: root?.scrollHeight ?? 0, ch: root?.clientHeight ?? 0 };
    });
    await page.screenshot({ path: target, type: 'png' });
    if (isOg) await page.screenshot({ path: path.join(root, 'public', 'og-image.png'), type: 'png' });
    await context.close();
    console.log(`✓ ${spec.file} (${spec.width}×${spec.height}) overflow ${overflow.sw - overflow.cw}/${overflow.sh - overflow.ch}${isOg ? ' + public/og-image.png' : ''}`);
    manifest.push({ file: spec.file, width: spec.width, height: spec.height, label: spec.label });
  }
} finally {
  await browser.close();
}

const readme = `# Kit réseaux sociaux — Enock J. Mignanwande · BIG 2027

Visuels générés par \`npm run social\` (Playwright + polices locales) pour rester fidèles à l'identité du site.

| Fichier | Format | Usage |
| --- | --- | --- |
${manifest.map((item) => `| \`${item.file}\` | ${item.width}×${item.height} | ${item.label} |`).join('\n')}

## Où les utiliser

- **Open Graph** : \`/og-image.png\` (1200×630) est déjà déclaré dans les métadonnées du site ; \`social/og-1200x630.png\` en est la copie.
- **LinkedIn** : image de partage ou bannière de profil avec \`linkedin-1200x627.png\` ; post carré avec \`instagram-1080x1080.png\`.
- **X (Twitter)** : \`x-1600x900.png\` pour les posts et la bannière.
- **GitHub** : \`github-1280x640.png\` comme bannière de profil ou de README.
- **Facebook** : \`facebook-cover-1640x856.png\` pour la couverture.
- **Instagram / TikTok** : \`instagram-1080x1080.png\` pour le feed, \`story-1080x1920.png\` pour les stories (contenu placé dans la zone sûre).

## Exemples de légendes

**LinkedIn / X**
> BIG 2027 : le prochain chapitre s'écrit déjà. Développeur web et bureau à Cotonou — fullstack, IA, web, bureau, mobile. [lien]

**Instagram**
> Cap 2027. Voir plus grand, construire utile, rayonner depuis Cotonou. — Enock J. Mignanwande, développeur web et bureau.

Les visuels sont générés localement, sans service tiers. Pour les régénérer : \`npm run social\`.
`;

fs.writeFileSync(path.join(outDir, 'README.md'), readme, 'utf8');
fs.writeFileSync(path.join(outDir, 'kit.json'), JSON.stringify({ generatedAt: new Date().toISOString(), baseUrl: '/social/', images: manifest }, null, 2) + '\n', 'utf8');
console.log(`\nKit social prêt dans ${outDir} (${manifest.length} visuels).`);