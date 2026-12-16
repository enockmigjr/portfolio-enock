import fs from 'node:fs';
import path from 'node:path';

// Vercel sert les fichiers de `dist/` avant les rewrites : sans `index.html`, la route `/`
// passe par la fonction Express et reçoit le rendu SEO/AEO dynamique (canonical, OG absolus, JSON-LD).
// La coquille Vite est conservée sous `dist/app-shell.html` pour le rendu serveur.
const distDir = path.resolve('dist');
const indexFile = path.join(distDir, 'index.html');
const shellFile = path.join(distDir, 'app-shell.html');

if (fs.existsSync(indexFile)) {
  fs.renameSync(indexFile, shellFile);
}
if (!fs.existsSync(shellFile)) {
  console.error('[build] Coquille HTML introuvable : dist/app-shell.html');
  process.exit(1);
}
console.log('[build] Coquille HTML prête : dist/app-shell.html (index.html retiré de dist)');