export type CoverTheme = 'acid' | 'flame' | 'bone' | 'cobalt' | 'ink';
export type MessageStatus = 'new' | 'read' | 'replied' | 'archived';

export interface BigPillar {
  title: string;
  text: string;
}

export interface Settings {
  name: string;
  shortName: string;
  initials: string;
  role: string;
  specialty: string;
  email: string;
  phone: string;
  location: string;
  timezone: string;
  availability: string;
  languages: string;
  cvUrl: string;
  heroKicker: string;
  heroLine1: string;
  heroLine2: string;
  heroLineItalic: string;
  heroDescription: string;
  aboutTitle: string;
  bio: string;
  aboutExtra: string;
  bigYear: string;
  bigEyebrow: string;
  bigManifesto: string;
  bigPillars: BigPillar[];
  contactTitle: string;
  contactItalic: string;
  contactText: string;
  seoTitle: string;
  seoDescription: string;
}

export interface Experience {
  id: number;
  role: string;
  company: string;
  period: string;
  location: string;
  summary: string;
  bullets: string[];
  tags: string[];
  current: boolean;
  sortOrder: number;
}

export interface Project {
  id: number;
  slug: string;
  title: string;
  category: string;
  year: string;
  client: string;
  summary: string;
  challenge: string;
  approach: string;
  details: string[];
  tags: string[];
  cover: CoverTheme;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface Skill {
  id: number;
  name: string;
  category: string;
  description: string;
  sortOrder: number;
}

export interface Education {
  id: number;
  degree: string;
  school: string;
  location: string;
  period: string;
  description: string;
  sortOrder: number;
}

export interface ContentPayload {
  settings: Settings;
  experiences: Experience[];
  projects: Project[];
  skills: Skill[];
  educations: Education[];
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
}

export interface VisitorRow {
  id: string;
  name: string;
  email: string;
  company: string;
  identifiedAt: string | null;
  note: string;
  city: string;
  country: string;
  timezone: string;
  language: string;
  device: string;
  browser: string;
  os: string;
  source: string;
  referrer: string;
  firstSeen: string;
  lastSeen: string;
  visitsCount: number;
  pageviewsCount: number;
  isLive: boolean;
}

export interface MessageRow {
  id: number;
  visitorId: string | null;
  name: string;
  email: string;
  company: string;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: string;
  readAt: string | null;
  repliedAt: string | null;
}

export interface PageviewRow {
  id: number;
  visitId: string;
  path: string;
  title: string;
  durationSeconds: number;
  createdAt: string;
}

export interface VisitDetail {
  id: string;
  startedAt: string;
  lastSeen: string;
  durationSeconds: number;
  landingPage: string;
  exitPage: string;
  pageviewsCount: number;
  source: string;
  medium: string;
  campaign: string;
  referrer: string;
  device: string;
  browser: string;
  os: string;
  city: string;
  country: string;
  timezone: string;
  language: string;
  pageviews: PageviewRow[];
}

export interface VisitorEvent {
  id: number;
  type: string;
  label: string;
  path: string;
  createdAt: string;
}

export interface VisitorDetail extends VisitorRow {
  visits: VisitDetail[];
  messages: MessageRow[];
  events: VisitorEvent[];
}

export interface LiveVisitor {
  visitorId: string;
  sessionId: string;
  label: string;
  path: string;
  city: string;
  country: string;
  device: string;
  source: string;
  lastSeen: string;
  identified: boolean;
}

export interface OverviewData {
  periodDays: number;
  generatedAt: string;
  kpis: {
    visitors: number;
    sessions: number;
    pageviews: number;
    messages: number;
    avgDurationSeconds: number;
    conversionRate: number;
  };
  previous: {
    visitors: number;
    sessions: number;
    pageviews: number;
    messages: number;
  };
  series: { date: string; label: string; visitors: number; sessions: number; pageviews: number }[];
  sources: { label: string; count: number }[];
  pages: { label: string; count: number }[];
  devices: { label: string; count: number }[];
  locations: { label: string; count: number }[];
  live: { count: number; visitors: LiveVisitor[] };
  recentVisitors: VisitorRow[];
  recentMessages: MessageRow[];
  unreadMessages: number;
}

export interface PulseData {
  live: number;
  unreadMessages: number;
  newMessagesToday: number;
}

export interface VisitorListResponse {
  items: VisitorRow[];
  total: number;
  page: number;
  limit: number;
  liveCount: number;
}

export interface MessageListResponse {
  items: MessageRow[];
  total: number;
  page: number;
  limit: number;
  counts: Record<'all' | MessageStatus, number>;
}