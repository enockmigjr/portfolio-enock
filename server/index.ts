import express, { type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { ZodError } from 'zod';
import { adminAuthRouter } from './admin-auth-routes';
import { adminRouter } from './admin-routes';
import { requireAdmin, requireAdminCsrf } from './auth';
import { config } from './config';
import { db, initDatabase } from './db';
import { publicRouter } from './public-routes';
import { renderHtml, renderLlmsFull, renderLlmsTxt, renderRobots, renderSitemap } from './seo';

initDatabase();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const hasFrontend = fs.existsSync(path.join(config.distDir, 'index.html'));
const useHttpsCsp = config.publicUrl.startsWith('https://');

app.use(
  helmet({
    contentSecurityPolicy: hasFrontend
      ? {
          useDefaults: true,
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'blob:'],
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"],
            upgradeInsecureRequests: useHttpsCsp ? [] : null,
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(compression());
app.use(express.json({ limit: '120kb' }));

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, service: 'portfolio-emj', time: new Date().toISOString() });
});

app.use('/api', publicRouter);
app.use('/api/admin', adminAuthRouter);
app.use('/api/admin', requireAdmin, requireAdminCsrf, adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ressource introuvable.' });
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(renderRobots(req));
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(renderSitemap(req));
});

app.get('/llms.txt', (req, res) => {
  res.type('text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(renderLlmsTxt(req));
});

app.get('/llms-full.txt', (req, res) => {
  res.type('text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(renderLlmsFull(req));
});

if (hasFrontend) {
  app.use(
    express.static(config.distDir, {
      index: false,
      maxAge: '1h',
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    })
  );

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api')) return next();
    if (path.extname(req.path)) return next();
    if (!req.accepts('html')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(renderHtml(req));
  });

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Introuvable');
  });
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send(
        "API du portfolio opérationnelle. Le front-end n'est pas encore compilé : lancez « npm run dev » (Vite sur http://localhost:5173) ou « npm run build » puis « npm start »."
      );
  });
  app.use((_req, res) => {
    res.status(404).json({ error: 'Ressource introuvable.' });
  });
}

app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;

  if (error instanceof ZodError) {
    const issue = error.issues[0];
    let message = issue?.message || 'Données invalides.';
    if (/^(Invalid|Expected|Too (small|big)|Unrecognized|Input|Cannot)/i.test(message)) {
      message = 'Données invalides. Vérifiez les champs du formulaire.';
    }
    res.status(400).json({ error: message, field: issue?.path?.join('.') || undefined });
    return;
  }

  const maybeBodyError = error as { type?: string; status?: number; message?: string };
  if (maybeBodyError?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Corps de requête JSON invalide.' });
    return;
  }
  if (maybeBodyError?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Requête trop volumineuse.' });
    return;
  }

  console.error(`[erreur] ${req.method} ${req.originalUrl}`, error instanceof Error ? error.stack : error);
  res.status(500).json({ error: 'Une erreur interne est survenue. Réessayez dans un instant.' });
});

const server = app.listen(config.port, () => {
  console.log(`\n  Portfolio EMJ — BIG 2027`);
  console.log(`  ➜ Site / API : http://localhost:${config.port}`);
  console.log(`  ➜ Admin      : http://localhost:${config.port}/admin`);
  console.log(`  ➜ Base       : ${config.dbPath}`);
  if (!hasFrontend) console.log('  ➜ Front-end  : mode développement (Vite) ou lancer « npm run build »');
  if (config.adminPassword === 'Big2027!Enock') {
    console.log('  ⚠ Mot de passe admin par défaut actif : changez-le dans Réglages après la première connexion.\n');
  }
});

function shutdown(): void {
  server.close(() => {
    try {
      db.close();
    } catch {
      // déjà fermée
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);