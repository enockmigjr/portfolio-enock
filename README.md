# Enock J. Mignanwande — Portfolio « BIG 2027 »

Portfolio créatif **fullstack** et son **back-office d'administration** pour Enock J. Mignanwande, développeur Web et Bureau (fullstack, IA, web, bureau, mobile) basé à Cotonou.

Le site public assume une direction artistique éditoriale afro-futuriste (hero sombre, canvas génératif, marquee acide, cartes chantiers, révélations au scroll, curseur sur mesure) et porte une signature forte : **BIG 2027 — Le prochain chapitre**. Derrière, une application Express + SQLite fournit tout le contenu, la mesure d'audience first-party, la réception des messages et une administration complète.

---

## Sommaire

- [Aperçu](#aperçu)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Accès à l'administration](#accès-à-ladministration)
- [Scripts npm](#scripts-npm)
- [Ce que contient le site](#ce-que-contient-le-site)
- [Mesure d'audience et confidentialité](#mesure-daudience-et-confidentialité)
- [Sécurité](#sécurité)
- [SEO, AEO et GEO](#seo-aeo-et-geo)
- [Visuels réseaux sociaux](#visuels-réseaux-sociaux)
- [Architecture](#architecture)
- [Déploiement](#déploiement)
- [Tests](#tests)
- [Notes techniques](#notes-techniques)
- [Réinitialiser la base](#réinitialiser-la-base)

---

## Aperçu

**Site public**

- Hero animé (canvas flow-field), préchargeur, navigation ancrée, menu mobile plein écran.
- **Profil** : carte d'identité éditoriale, biographie, langues, téléchargement du CV PDF.
- **Savoir-faire** : 5 compétences (Développement Fullstack, Programmation Web, Intégration de l'IA, Gestion de projet, Résolution de problèmes).
- **Parcours** : 3 expériences (Kamgoko, Intside, Freelance) avec tous leurs bullets, et 2 formations (Licence Génie logiciel — ESGIS Bénin ; Baccalauréat — Martin Luther King).
- **Chantiers** : 4 dossiers de mission (Kamgoko, Intside, Freelance, et le 4e chapitre **BIG 2027 — Le prochain chapitre**), chacun avec sa page dédiée `/chantiers/:slug` (contexte, approche, livrables, technologies).
- **BIG 2027** : manifeste, 4 piliers (Voir plus grand, IA utile, Rayonner depuis Cotonou, Impact mesurable) et bandeau de statut « Cap 2027 » (pastille « Cap 2027 en préparation » avant le 1er janvier, « Chapitre 2027 en cours » ensuite) — sans compte à rebours.
- **FAQ** : 6 questions-réponses générées depuis le contenu (profil, disponibilité, compétences, chantiers, contact), visibles dans la section `#faq` et exposées en JSON-LD `FAQPage`.
- **Contact** : coordonnées réelles, copie de l'e-mail, formulaire validé côté client et serveur, honeypot anti-robot, confirmation personnalisée.
- Page 404 éditoriale, politique de confidentialité en modale, téléchargement du CV.

**Administration** (`/admin`)

- **Vue d'ensemble** : KPI réels sur 7 / 14 / 30 / 90 jours (visiteurs uniques, sessions, pages vues, messages), courbe d'audience, visiteurs en direct, sources, pages, appareils, localisations, derniers visiteurs et derniers messages.
- **Visiteurs** : liste filtrable (période, statut identifié/anonyme, recherche), fiche détaillée (identité, parcours, visites, pages vues, événements, messages), note privée, suppression, export CSV.
- **Messages** : boîte de réception avec onglets (Tous / Nouveaux / Lus / Répondus / Archivés), recherche, lecture (marquage automatique comme lu), changement de statut, réponse par e-mail, suppression confirmée, export CSV.
- **Contenu** : édition de tous les textes (profil, hero, biographie, manifeste et piliers BIG 2027, contact, SEO), CRUD complet et réordonnancement des expériences, chantiers, compétences et formations.
- **Réglages** : compte (nom, e-mail), changement de mot de passe, révocation des autres sessions, purge des données de mesure anciennes.

---

## Stack technique

| Couche | Technologies |
| --- | --- |
| Front-end | Vite 8, React 19, TypeScript, React Router 7, lucide-react |
| Styles | CSS sur mesure (polices Archivo, Space Grotesk, Instrument Serif, JetBrains Mono via `@fontsource`) |
| Back-end | Node.js, Express 5, `node:sqlite` (SQLite natif, aucune dépendance native à compiler), zod 4, helmet, compression |
| Build serveur | tsup (bundle ESM vers `dist-server/`) |
| Outils | tsx, concurrently, TypeScript |
| Tests | scripts Node natifs (`tests/api.test.mjs`) + Playwright (`playwright-core`, `tests/e2e.test.mjs`) |

Prérequis : **Node.js ≥ 22.13** (testé avec Node 24.18). Aucun service externe n'est requis : la base est un simple fichier SQLite.

---

## Démarrage rapide

```bash
npm install
npm run dev
```

- Site public (Vite) : http://localhost:5173
- API et administration (Express) : http://localhost:3001 — le proxy Vite relaie `/api` vers Express.
- Administration en développement : http://localhost:5173/admin

Pour la production locale :

```bash
npm run build
npm start
```

- `npm run build` enchaîne le typecheck, le build Vite (`dist/`) et le bundle serveur (`dist-server/index.js`).
- `npm start` lance `node dist-server/index.js` : Express sert l'API, l'administration et le site compilé sur http://localhost:3001.
- Le serveur crée et peuple automatiquement la base au premier démarrage (`data/portfolio.db`).

---

## Variables d'environnement

Le serveur charge automatiquement un fichier `.env` à la racine s'il existe (aucun `.env` n'est fourni). Toutes les variables sont optionnelles.

| Variable | Défaut | Rôle |
| --- | --- | --- |
| `PORT` | `3001` | Port HTTP du serveur Express. |
| `DATABASE_PATH` | `data/portfolio.db` | Chemin du fichier SQLite (absolu ou relatif à la racine). |
| `ADMIN_EMAIL` | `admin@enock.dev` | E-mail du compte administrateur **créé au premier démarrage uniquement** (si aucun admin n'existe en base). |
| `ADMIN_PASSWORD` | `Big2027!Enock` | Mot de passe initial du compte administrateur (même condition). |
| `ANALYTICS_SALT` | *(vide)* | Sel HMAC pour hacher les adresses IP. S'il est vide, un sel aléatoire est généré et stocké dans la table `meta` de la base. |
| `PUBLIC_URL` | *(vide)* | Origine publique du site (ex. `https://enock.dev`) utilisée pour `robots.txt`, `sitemap.xml`, les balises `canonical`, `og:url` et `og:image`. Vide, l'origine est déduite de chaque requête. |
| `NODE_ENV` | — | `production` active notamment le cookie de session `Secure` lorsque `PUBLIC_URL` commence par `https://`. |

---

## Accès à l'administration

- URL : `/admin` (redirige vers `/admin/overview`).
- Identifiants par défaut : **`admin@enock.dev`** / **`Big2027!Enock`**.

> **Important** : changez le mot de passe dès la première connexion dans _Réglages → Mot de passe_, ou définissez `ADMIN_EMAIL` / `ADMIN_PASSWORD` avant le premier démarrage. Une fois la base créée, ces variables ne modifient plus le compte existant. Le serveur affiche un avertissement au démarrage tant que le mot de passe par défaut est utilisé.

---

## Scripts npm

| Script | Description |
| --- | --- |
| `npm run dev` | Lance l'API Express (tsx watch, port 3001) et Vite (port 5173) en parallèle. |
| `npm run build` | Typecheck + build client (`dist/`) + bundle serveur (`dist-server/`). |
| `npm start` | Démarre le serveur de production depuis `dist-server/index.js`. |
| `npm run typecheck` | Vérifie les types du client et du serveur (`tsc --noEmit`). |
| `npm run test:api` | 59 contrôles d'intégration de l'API sur un serveur et une base isolés. |
| `npm run test:e2e` | 35 contrôles de bout en bout dans Chromium (site public, mobile, admin). |
| `npm test` | Enchaîne `test:api` puis `test:e2e` (nécessite `npm run build` au préalable). |
| `npm run social` | Régénère les visuels réseaux sociaux dans `public/social/` (Playwright + polices locales). |

---

## Ce que contient le site

Tout le contenu éditorial vit en base et se modifie dans **Administration → Contenu** :

- **Profil & 2027** : identité (nom, prénom court, initiales, rôle, spécialité), e-mail, téléphone, localisation, fuseau horaire, disponibilité, langues, lien du CV, textes du hero, biographie, manifeste BIG 2027 et ses 1 à 4 piliers, textes de la section contact, métadonnées SEO.
- **Expériences** : poste, entreprise, période, lieu, résumé, bullets, tags, case « poste actuel », ordre d'affichage.
- **Chantiers** : titre, slug (généré depuis le titre si vide, unique), catégorie, année, client, accroche, contexte, approche, livrables, technologies, couverture graphique (`acid`, `flame`, `bone`, `cobalt`, `ink`), mise en avant, publication (un brouillon n'apparaît ni sur le site ni dans le sitemap).
- **Compétences** et **Formations** : CRUD et réordonnancement.

Les quatre chantiers livrés avec le portfolio sont des dossiers de mission dérivés du CV ; le quatrième, **BIG 2027**, est explicitement étiqueté « Vision · Cap 2027 ». Aucun client, chiffre ou technologie absents du CV n'a été inventé.

Les modifications publiques sont immédiates (contenu servi par `/api/content`, sans reconstruction). La FAQ (`shared/faq.ts`) et les fichiers `llms.txt` sont recalculés à partir de ce même contenu à chaque requête : aucune donnée à ressaisir.

---

## Mesure d'audience et confidentialité

La mesure d'audience est **first-party**, sans cookie publicitaire ni service tiers :

- Identifiants visiteur/session générés par le navigateur (`localStorage` / `sessionStorage`), envoyés aux points d'entrée `/api/track/session`, `/api/track/pageview`, `/api/track/heartbeat` et `/api/track/event`.
- Heartbeat toutes les 20 s pour la durée de présence ; un visiteur est « en direct » s'il a donné signe de vie depuis moins de 2 minutes.
- Sources classées côté serveur (Direct, Google, LinkedIn, GitHub, X, WhatsApp, etc. ou référent), pages vues, appareils, navigateurs, système, langue et localisation **estimée** (fuseau horaire + en-têtes edge éventuels).
- Les robots connus sont ignorés (`tracked: false`).
- **Aucune adresse IP en clair n'est stockée** : seule une empreinte HMAC-SHA256 (avec sel) est conservée pour la limitation de débit.
- L'identité d'un visiteur (nom, e-mail, entreprise) n'est renseignée que lorsqu'il l'envoie lui-même via le formulaire de contact.
- Notes privées, suppression manuelle d'un visiteur, purge par ancienneté (1 à 3650 jours) et exports CSV UTF-8 (BOM, séparateur virgule) depuis l'administration.
- Les KPI affichés sont toujours calculés à partir des événements réellement enregistrés : aucun chiffre n'est simulé.

---

## Sécurité

- **Mots de passe** : dérivation `scrypt` (sel aléatoire par mot de passe), comparaison à temps constant.
- **Sessions** : jeton aléatoire de 32 octets, seul son SHA-256 est stocké en base ; durée de vie 7 jours ; cookie `emj_admin` `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` en HTTPS.
- **CSRF** : toute mutation admin exige l'en-tête `X-Requested-With: emj-admin` et interdit une origine étrangère.
- **Limitation de débit** : connexion admin (5 échecs / 10 min par IP, réponse 429 avec `Retry-After`), formulaire de contact (5 envois / 15 min).
- **Anti-robot** : honeypot invisible dans le formulaire de contact (réponse silencieuse sans création de message).
- **Validation** : schémas `zod` stricts sur toutes les entrées, requêtes SQL préparées, corps JSON limité à 120 Ko.
- **En-têtes** : `helmet` avec CSP (`default-src 'self'`, `script-src 'self'`, `frame-ancestors 'none'`, etc.), `X-Content-Type-Options: nosniff`, `X-Powered-By` désactivé.
- **Erreurs uniformes** : la connexion renvoie toujours « E-mail ou mot de passe incorrect. » en cas d'échec.

---

## SEO, AEO et GEO

Le site couvre les trois couches de visibilité, plus le référencement local et le partage social :

- **SEO classique** : `GET /robots.txt` et `GET /sitemap.xml` générés dynamiquement (sitemap absolu listant l'accueil et les chantiers **publiés** avec leur date de dernière modification), `canonical`, `og:url`, `og:image` absolue (`/og-image.png`, 1200×630), `og:type=article` et `<title>`/`description` propres à chaque chantier, `noindex, nofollow` sur `/admin`, `noindex, follow` sur les routes inconnues (soft-404), `max-image-preview:large`, `max-snippet:-1`, `max-video-preview:-1`, flux `<link rel="alternate" type="text/plain">` vers le résumé LLM.
- **AEO (Answer Engine Optimization)** : section FAQ publique visible (`#faq`, 6 questions) calculée depuis le contenu ; graphe JSON-LD enrichi côté serveur pour garantir la parité avec le rendu client : `Person` (identité, contact, `knowsAbout`, `knowsLanguage`, `alumniOf`, `hasOccupation`, `worksFor`, `sameAs` GitHub), `WebSite`, `ProfilePage` avec `SpeakableSpecification` (titres, description, réponses FAQ), `FAQPage` (`Question`/`Answer`), `CreativeWork` et `BreadcrumbList` sur les pages chantiers.
- **GEO (Generative Engine Optimization)** : `/llms.txt` (résumé structuré : profil, résumé, chantiers, compétences, parcours, formation, FAQ, pages) et `/llms-full.txt` (CV complet en Markdown : chaque expérience avec ses bullets, chaque chantier avec enjeu, approche, livrables, mots-clés, piliers BIG 2027, FAQ, contact). Les deux fichiers sont générés dynamiquement depuis la base (donc toujours à jour après une modification dans l'admin) et référencés dans `robots.txt`.
- **Crawlers IA** : `robots.txt` déclare explicitement les groupes `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-Web`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`, `CCBot` et `Bytespider` (accès autorisé au site public, `/admin` et `/api/` bloqués).
- **SEO local (Cotonou, Bénin)** : balises `geo.region=BJ`, `geo.placename=Cotonou, Bénin`, `geo.position` et `ICBM`, `address` et `occupationLocation` dans le JSON-LD, localisation présente dans `llms.txt`.
- **SMO (Social Media Optimization)** : Open Graph complet (`og:type`, `og:locale`, `og:site_name`, `og:title`, `og:description`, `og:image` + `type`, `width`, `height`, `alt`, `og:url`), Twitter Card `summary_large_image` avec textes alternatifs d'image, et kit de visuels prêts à publier (voir ci-dessous).
- Les routes `/robots.txt`, `/sitemap.xml`, `/llms.txt` et `/llms-full.txt` sont servies par Express avec un `Cache-Control: public, max-age=3600`. En développement avec Vite seul, ces routes ne sont pas toutes relayées : utilisez le serveur Express (`npm run dev` ou `npm start`).

---

## Visuels réseaux sociaux

Le dossier `public/social/` contient un kit de 7 visuels PNG cohérents avec l'identité du site, générés en HTML/CSS avec les polices locales du portfolio (aucune IA d'image, donc aucun texte déformé) :

| Fichier | Format | Usage |
| --- | --- | --- |
| `og-1200x630.png` | 1200×630 | Partage web / Open Graph (copie de `/og-image.png`) |
| `linkedin-1200x627.png` | 1200×627 | LinkedIn / Facebook / X — image de partage |
| `x-1600x900.png` | 1600×900 | X (Twitter) — carte large / bannière |
| `github-1280x640.png` | 1280×640 | GitHub — bannière de profil ou de README |
| `facebook-cover-1640x856.png` | 1640×856 | Facebook — couverture |
| `instagram-1080x1080.png` | 1080×1080 | Instagram / LinkedIn — post carré |
| `story-1080x1920.png` | 1080×1920 | Instagram / TikTok — story (contenu dans la zone sûre) |

- `public/social/README.md` rappelle chaque format et propose des légendes prêtes à l'emploi ; `public/social/kit.json` décrit le manifeste.
- L'archive `public/social-kit.zip` regroupe le tout (téléchargeable à `/social-kit.zip`).
- Régénération : `npm run social` (script `scripts/generate-social.mjs`, templates dans `scripts/social-templates.mjs`, Playwright + Chromium). Définissez `CHROME_PATH` si Chromium n'est pas trouvé.
- Aucun handle ni domaine n'a été inventé : les visuels n'affichent que des informations du CV (nom, rôle, localisation, e-mail, disponibilité).

---

## Architecture

```text
.
├─ index.html                  # Coquille HTML (SEO/AEO, métadonnées géo, JSON-LD de base)
├─ public/                     # favicon, manifest, og-image.png, cv/, social/, social-kit.zip
├─ shared/
│  ├─ types.ts                 # Types partagés client / serveur
│  └─ faq.ts                   # Générateur partagé des questions-réponses (FAQ, JSON-LD, llms.txt)
├─ scripts/
│  ├─ generate-social.mjs      # Génération Playwright des visuels réseaux sociaux
│  └─ social-templates.mjs     # Templates HTML/CSS des cartes sociales
├─ server/
│  ├─ index.ts                 # Application Express, sécurité, routes SEO, fallback SPA
│  ├─ config.ts                # Variables d'environnement
│  ├─ db.ts                    # Schéma SQLite, seed initial, accès aux données
│  ├─ seed-data.ts             # Contenu par défaut (CV, chantiers, BIG 2027)
│  ├─ schemas.ts               # Validations zod
│  ├─ auth.ts                  # Sessions, CSRF, limitations de débit
│  ├─ admin-auth-routes.ts     # /api/admin/login, /logout
│  ├─ admin-routes.ts          # /api/admin/* (compte, stats, visiteurs, messages, purge)
│  ├─ admin-content-routes.ts  # /api/admin/* (settings, expériences, chantiers, compétences, formations)
│  ├─ public-routes.ts         # /api/content, /api/track/*, /api/contact
│  ├─ tracking.ts              # Enregistrement d'audience, identification, purge
│  ├─ queries.ts               # Agrégations tableau de bord, listes, exports CSV
│  ├─ seo.ts                   # robots.txt, sitemap.xml, llms.txt, llms-full.txt, HTML enrichi et JSON-LD
│  ├─ visitor-utils.ts         # Détection bots, sources, localisation estimée
│  ├─ request.ts               # IP client, hachage HMAC
│  └─ crypto.ts                # scrypt, SHA-256, HMAC, jetons
├─ src/
│  ├─ main.tsx, App.tsx        # Point d'entrée et routes (React Router)
│  ├─ pages/                   # Home, ProjectDetail, NotFound
│  ├─ components/              # Header, Footer, HeroCanvas, Dialog, Preloader, sections/*
│  ├─ lib/                     # analytics, api, content, format, hooks
│  ├─ admin/                   # AdminApp, Login, adminApi, ui, pages/* (Overview, Visitors, Messages, Content, Settings)
│  └─ styles/                  # base, public-a…g, pages, admin
├─ tests/
│  ├─ api.test.mjs             # Tests d'intégration API
│  └─ e2e.test.mjs             # Tests navigateur (Playwright)
├─ data/                       # Base SQLite (créée au démarrage, non versionnée)
└─ dist/, dist-server/         # Artefacts de build
```

---

## Tests

```bash
npm run build
npm test
```

- Chaque suite démarre **son propre serveur** sur une base SQLite temporaire (port 3199 pour l'API, 3198 pour l'E2E ; surchargeables via `TEST_API_PORT` / `TEST_E2E_PORT`) avec des identifiants admin dédiés : la base de production `data/portfolio.db` et le serveur du port 3001 ne sont jamais touchés.
- `tests/api.test.mjs` couvre : contenu public et CV, SEO/AEO/GEO (robots + crawlers IA, sitemap, HTML pré-rendu, JSON-LD `ProfilePage`/`FAQPage`/`WebSite`/`BreadcrumbList`, métadonnées géo, `llms.txt` et `llms-full.txt`, visuels sociaux, noindex), en-têtes de sécurité, tracking (session, page vue, heartbeat, événement, bots, payloads invalides), contact (validation, honeypot, identification, rate limit), authentification admin (cookie, CSRF, sessions, mot de passe, rate limit), tableau de bord, visiteurs (filtres, fiche, note, exports CSV, suppression), messages (pagination, recherche, statuts, export, suppression), CRUD + réordonnancement de chaque entité de contenu, conflits de slug, purge, suppression visiteur, absence d'IP en clair, robustesse (JSON malformé, corps trop volumineux, 404).
- `tests/e2e.test.mjs` pilote Chromium (desktop 1440×900 et mobile 390×844, plus un contrôle menu à 320 px) : accueil, absence de débordement horizontal, statut BIG 2027 sans décompte, FAQ interactive et JSON-LD, CV, pages chantiers, 404, menu mobile sans débordement, formulaire de contact (erreurs puis envoi réel), connexion admin, vue d'ensemble, fiche visiteur + note + export CSV, boîte de réception (lecture, statuts, export CSV, suppression), création/réordonnancement/suppression d'entités de contenu, réglages (compte, mot de passe, sessions, purge) et déconnexion.
- Navigateur : `playwright-core` utilise un Chromium installé localement. Définissez `CHROME_PATH` si aucun navigateur n'est trouvé aux emplacements habituels (Chrome, Edge, Chromium Playwright).

---

## Déploiement

### Serveur classique (VPS, Docker, etc.)

```bash
npm ci
npm run build
NODE_ENV=production PUBLIC_URL=https://votre-domaine.tld ANALYTICS_SALT=... ADMIN_EMAIL=... ADMIN_PASSWORD=... npm start
```

- Le serveur écoute sur `PORT` (3001 par défaut) et sert le site, l'API, l'admin, le CV et les fichiers SEO depuis un seul processus.
- La base SQLite vit dans `data/portfolio.db` (ou `DATABASE_PATH`). Sauvegardez ce fichier (et ses `-wal`/`-shm`) : il contient le contenu, les messages et l'audience.
- Placez un reverse proxy HTTPS devant (Caddy, Nginx, Traefik) et définissez `PUBLIC_URL` pour que `canonical`, `og:image`, `sitemap.xml`, `robots.txt` et `llms.txt` utilisent l'origine publique.
- Le cookie admin devient `Secure` automatiquement lorsque `NODE_ENV=production` et `PUBLIC_URL` commence par `https://`.
- Changez le mot de passe par défaut dès la première connexion.

### Vercel — prérequis de persistance

Le projet n'est pas encore déployé sur Vercel : le code est prêt (dépôt GitHub, `.gitignore`, `engines.node >= 22.13`), mais **SQLite local ne persiste pas sur Vercel** (système de fichiers serverless éphémère, fonctions réparties). Un déploiement Vercel réellement fonctionnel demande :

1. **Une base hébergée** compatible avec le code (Turso/libSQL, Postgres/Neon, etc.) et le remplacement de la couche `node:sqlite` synchrone par un client asynchrone, ou un serveur Node classique capable de monter un volume persistant.
2. **L'adaptation serverless du serveur** : extraire l'application Express de `server/index.ts` (pas de `listen`), l'exposer via `api/index.ts` + des réécritures `vercel.json` (y compris pour `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) et définir `PUBLIC_URL`, `ANALYTICS_SALT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATABASE_URL`/`TURSO_AUTH_TOKEN` dans les variables d'environnement Vercel.
3. **L'authentification Vercel** (CLI ou import du dépôt GitHub depuis le tableau de bord Vercel) et, si la base est hébergée, la création de celle-ci.

Tant que ces points ne sont pas tranchés, un déploiement Vercel fonctionnerait pour le site public mais perdrait les comptes admin, les messages et les statistiques à chaque redémarrage de fonction : ce n'est pas une option acceptable pour la version de production.

---

## Notes techniques

- **`node:sqlite` et bundling** : `server/db.ts` charge `node:sqlite` via `createRequire(import.meta.url)`. tsup réécrivait sinon l'import statique en `import { DatabaseSync } from "sqlite"` (paquet inexistant, `ERR_MODULE_NOT_FOUND` au démarrage). Ne pas revenir à un import statique.
- **Base SQLite** : mode WAL, clés étrangères activées ; les lignes renvoyées par `node:sqlite` sont converties explicitement vers les types de `shared/types.ts`.
- **Statut BIG 2027 (sans décompte)** : le compte à rebours a été retiré. La section affiche un bandeau calculé via `useNow(60000)` : avant le 1er janvier de `bigYear`, pastille « Cap 2027 en préparation » et texte « Le prochain chapitre s'écrit déjà. » ; après, « Chapitre 2027 en cours » et « Le chapitre est ouvert. On construit la suite. ». Aucun champ de réglage supplémentaire n'a été ajouté.
- **Polices** : embarquées dans le bundle via `@fontsource` (aucune requête vers un CDN, conforme à la CSP `font-src 'self'`).
- **Copie / déploiement** : voir [Déploiement](#déploiement).
- **Menu mobile** : `.mobile-menu` est borné (`overflow-x: hidden`) et le texte décoratif `.mobile-menu__bg` est contenu (`right: 0; max-width: 100%`) pour éviter tout débordement horizontal sur petit écran (vérifié à 390, 360 et 320 px).

---

## Réinitialiser la base

Pour repartir du contenu de démonstration (CV + 4 chantiers + 4 piliers + compte admin par défaut) :

1. Arrêter le serveur.
2. Supprimer `data/portfolio.db`, `data/portfolio.db-wal` et `data/portfolio.db-shm`.
3. Redémarrer (`npm start` ou `npm run dev`) : la base est recréée et repeuplée automatiquement.

---

© 2026 Enock J. Mignanwande — Tous droits réservés.