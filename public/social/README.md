# Kit réseaux sociaux — Enock J. Mignanwande · BIG 2027

Visuels générés par `npm run social` (Playwright + polices locales) pour rester fidèles à l'identité du site.

| Fichier | Format | Usage |
| --- | --- | --- |
| `linkedin-1200x627.png` | 1200×627 | LinkedIn / Facebook / X — partage 1200×627 |
| `x-1600x900.png` | 1600×900 | X (Twitter) — bannière / carte 1600×900 |
| `github-1280x640.png` | 1280×640 | GitHub — bannière de profil 1280×640 |
| `facebook-cover-1640x856.png` | 1640×856 | Facebook — couverture 1640×856 |
| `instagram-1080x1080.png` | 1080×1080 | Instagram / LinkedIn — post carré 1080×1080 |
| `story-1080x1920.png` | 1080×1920 | Instagram / TikTok — story 1080×1920 (zones sûres respectées) |
| `og-1200x630.png` | 1200×630 | Open Graph / partage web 1200×630 (identique à /og-image.png) |

## Où les utiliser

- **Open Graph** : `/og-image.png` (1200×630) est déjà déclaré dans les métadonnées du site ; `social/og-1200x630.png` en est la copie.
- **LinkedIn** : image de partage ou bannière de profil avec `linkedin-1200x627.png` ; post carré avec `instagram-1080x1080.png`.
- **X (Twitter)** : `x-1600x900.png` pour les posts et la bannière.
- **GitHub** : `github-1280x640.png` comme bannière de profil ou de README.
- **Facebook** : `facebook-cover-1640x856.png` pour la couverture.
- **Instagram / TikTok** : `instagram-1080x1080.png` pour le feed, `story-1080x1920.png` pour les stories (contenu placé dans la zone sûre).

## Exemples de légendes

**LinkedIn / X**
> BIG 2027 : le prochain chapitre s'écrit déjà. Développeur web et bureau à Cotonou — fullstack, IA, web, bureau, mobile. [lien]

**Instagram**
> Cap 2027. Voir plus grand, construire utile, rayonner depuis Cotonou. — Enock J. Mignanwande, développeur web et bureau.

Les visuels sont générés localement, sans service tiers. Pour les régénérer : `npm run social`.
