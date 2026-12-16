import type { Request } from 'express';

export interface ParsedUserAgent {
  device: string;
  browser: string;
  os: string;
  isBot: boolean;
}

const BOT_RE = /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|pinterest|vkshare|w3c_validator|lighthouse|pagespeed|pingdom|uptime|monitor|headlesschrome|phantomjs|puppeteer|curl\/|wget\/|python-requests|go-http-client|axios\/|node-fetch|undici/i;

export function parseUserAgent(userAgent: string): ParsedUserAgent {
  const ua = userAgent || '';
  if (BOT_RE.test(ua)) {
    return { device: 'Robot', browser: 'Robot', os: 'Robot', isBot: true };
  }

  let device = 'Ordinateur';
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    device = 'Tablette';
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    device = 'Mobile';
  }

  let os = 'Inconnu';
  if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Inconnu';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/firefox\/|fxios/i.test(ua)) browser = 'Firefox';
  else if (/chrome\/|crios\//i.test(ua)) browser = 'Chrome';
  else if (/safari\//i.test(ua)) browser = 'Safari';

  return { device, browser, os, isBot: false };
}

const TIMEZONE_LOCATIONS: Record<string, { city: string; country: string }> = {
  'Africa/Porto-Novo': { city: 'Cotonou', country: 'Bénin' },
  'Africa/Lagos': { city: 'Lagos', country: 'Nigeria' },
  'Africa/Abidjan': { city: 'Abidjan', country: "Côte d'Ivoire" },
  'Africa/Accra': { city: 'Accra', country: 'Ghana' },
  'Africa/Lome': { city: 'Lomé', country: 'Togo' },
  'Africa/Dakar': { city: 'Dakar', country: 'Sénégal' },
  'Africa/Douala': { city: 'Douala', country: 'Cameroun' },
  'Africa/Kinshasa': { city: 'Kinshasa', country: 'RD Congo' },
  'Africa/Nairobi': { city: 'Nairobi', country: 'Kenya' },
  'Africa/Casablanca': { city: 'Casablanca', country: 'Maroc' },
  'Africa/Algiers': { city: 'Alger', country: 'Algérie' },
  'Africa/Tunis': { city: 'Tunis', country: 'Tunisie' },
  'Africa/Johannesburg': { city: 'Johannesburg', country: 'Afrique du Sud' },
  'Africa/Kigali': { city: 'Kigali', country: 'Rwanda' },
  'Africa/Libreville': { city: 'Libreville', country: 'Gabon' },
  'Africa/Bamako': { city: 'Bamako', country: 'Mali' },
  'Africa/Ouagadougou': { city: 'Ouagadougou', country: 'Burkina Faso' },
  'Africa/Niamey': { city: 'Niamey', country: 'Niger' },
  'Europe/Paris': { city: 'Paris', country: 'France' },
  'Europe/Brussels': { city: 'Bruxelles', country: 'Belgique' },
  'Europe/Zurich': { city: 'Genève', country: 'Suisse' },
  'Europe/London': { city: 'Londres', country: 'Royaume-Uni' },
  'Europe/Berlin': { city: 'Berlin', country: 'Allemagne' },
  'Europe/Madrid': { city: 'Madrid', country: 'Espagne' },
  'Europe/Rome': { city: 'Rome', country: 'Italie' },
  'Europe/Lisbon': { city: 'Lisbonne', country: 'Portugal' },
  'Europe/Amsterdam': { city: 'Amsterdam', country: 'Pays-Bas' },
  'Europe/Luxembourg': { city: 'Luxembourg', country: 'Luxembourg' },
  'America/New_York': { city: 'New York', country: 'États-Unis' },
  'America/Chicago': { city: 'Chicago', country: 'États-Unis' },
  'America/Los_Angeles': { city: 'Los Angeles', country: 'États-Unis' },
  'America/Toronto': { city: 'Toronto', country: 'Canada' },
  'America/Montreal': { city: 'Montréal', country: 'Canada' },
  'America/Fortaleza': { city: 'Fortaleza', country: 'Brésil' },
  'America/Sao_Paulo': { city: 'São Paulo', country: 'Brésil' },
  'America/Port-au-Prince': { city: 'Port-au-Prince', country: 'Haïti' },
  'America/Martinique': { city: 'Fort-de-France', country: 'France' },
  'Indian/Mauritius': { city: 'Port-Louis', country: 'Maurice' },
  'Asia/Dubai': { city: 'Dubaï', country: 'Émirats arabes unis' },
  'Asia/Tokyo': { city: 'Tokyo', country: 'Japon' },
  'Asia/Singapore': { city: 'Singapour', country: 'Singapour' },
  'Asia/Shanghai': { city: 'Shanghai', country: 'Chine' },
  'Asia/Kolkata': { city: 'Mumbai', country: 'Inde' },
  'Australia/Sydney': { city: 'Sydney', country: 'Australie' },
};

const COUNTRY_NAMES: Record<string, string> = {
  BJ: 'Bénin',
  FR: 'France',
  BE: 'Belgique',
  CH: 'Suisse',
  CA: 'Canada',
  US: 'États-Unis',
  CI: "Côte d'Ivoire",
  SN: 'Sénégal',
  TG: 'Togo',
  NG: 'Nigeria',
  GH: 'Ghana',
  CM: 'Cameroun',
  GA: 'Gabon',
  CD: 'RD Congo',
  CG: 'Congo',
  ML: 'Mali',
  BF: 'Burkina Faso',
  NE: 'Niger',
  KE: 'Kenya',
  MA: 'Maroc',
  DZ: 'Algérie',
  TN: 'Tunisie',
  ZA: 'Afrique du Sud',
  RW: 'Rwanda',
  GB: 'Royaume-Uni',
  DE: 'Allemagne',
  ES: 'Espagne',
  IT: 'Italie',
  PT: 'Portugal',
  NL: 'Pays-Bas',
  LU: 'Luxembourg',
  BR: 'Brésil',
  HT: 'Haïti',
  MU: 'Maurice',
  AE: 'Émirats arabes unis',
  JP: 'Japon',
  SG: 'Singapour',
  CN: 'Chine',
  IN: 'Inde',
  AU: 'Australie',
};

export function sanitizeTimezone(value: string): string {
  const tz = (value || '').trim();
  return /^[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+)?$/.test(tz) && tz.length <= 64 ? tz : '';
}

export function sanitizeLanguage(value: string): string {
  const lang = (value || '').trim();
  return /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/.test(lang) && lang.length <= 20 ? lang : '';
}

export function sanitizeScreen(value: string): string {
  const screen = (value || '').trim();
  return /^\d{2,5}x\d{2,5}$/.test(screen) ? screen : '';
}

function headerValue(req: Request, names: string[]): string {
  for (const name of names) {
    const value = req.headers[name];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function resolveLocation(req: Request, timezone: string): { city: string; country: string } {
  const rawCountry = headerValue(req, ['x-vercel-ip-country', 'cf-ipcountry', 'x-country-code', 'x-geo-country']).toUpperCase();
  const rawCity = headerValue(req, ['x-vercel-ip-city', 'x-geo-city', 'x-city']);
  let city = '';
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity).slice(0, 80);
    } catch {
      city = rawCity.slice(0, 80);
    }
  }
  const country = rawCountry ? COUNTRY_NAMES[rawCountry] || rawCountry.slice(0, 60) : '';
  if (country || city) {
    return { country, city };
  }
  const tzLocation = TIMEZONE_LOCATIONS[timezone];
  if (tzLocation) return { ...tzLocation };
  return { country: '', city: '' };
}

const SOURCE_MAP: Array<[RegExp, string]> = [
  [/google\./i, 'Google'],
  [/linkedin\.|lnkd\.in/i, 'LinkedIn'],
  [/github\./i, 'GitHub'],
  [/facebook\.|fb\.me|fb\.com|l\.facebook/i, 'Facebook'],
  [/instagram\./i, 'Instagram'],
  [/t\.co$|x\.com$|twitter\./i, 'X (Twitter)'],
  [/wa\.me|whatsapp\./i, 'WhatsApp'],
  [/bing\./i, 'Bing'],
  [/duckduckgo\./i, 'DuckDuckGo'],
  [/youtube\.|youtu\.be/i, 'YouTube'],
  [/malt\./i, 'Malt'],
  [/welcometothejungle\./i, 'Welcome to the Jungle'],
  [/indeed\./i, 'Indeed'],
  [/tiktok\./i, 'TikTok'],
];

export function classifySource(referrer: string, utmSource: string, req: Request): string {
  const utm = (utmSource || '').trim().slice(0, 80);
  if (utm) return utm.charAt(0).toUpperCase() + utm.slice(1);
  const ref = (referrer || '').trim().slice(0, 1000);
  if (!ref) return 'Direct';
  try {
    const url = new URL(ref);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    const ownHost = String(req.headers.host || '').split(':')[0].replace(/^www\./i, '').toLowerCase();
    const bareHost = host.split(':')[0];
    if (ownHost && (bareHost === ownHost || bareHost.endsWith(`.${ownHost}`))) return 'Interne';
    if (bareHost === 'localhost' || bareHost === '127.0.0.1') return 'Interne';
    for (const [pattern, label] of SOURCE_MAP) {
      if (pattern.test(bareHost)) return label;
    }
    return bareHost.slice(0, 80) || 'Référent inconnu';
  } catch {
    return 'Référent inconnu';
  }
}

export function cleanReferrer(referrer: string): string {
  const value = (referrer || '').trim().slice(0, 1000);
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.username = '';
    url.password = '';
    return url.toString().slice(0, 1000);
  } catch {
    return '';
  }
}