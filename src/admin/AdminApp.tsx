import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  ExternalLink,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings as SettingsIcon,
  Users,
  X,
} from 'lucide-react';
import type { AdminUser, PulseData } from '../../shared/types';
import { ApiError } from '../lib/api';
import { Content } from './pages/Content';
import { Messages } from './pages/Messages';
import { Overview } from './pages/Overview';
import { Settings } from './pages/Settings';
import { Visitors } from './pages/Visitors';
import {
  ADMIN_PULSE_EVENT,
  ADMIN_UNAUTHORIZED_EVENT,
  adminApi,
  adminLogout,
  errorMessage,
} from './adminApi';
import { Avatar, ToastProvider } from './ui';
import { Login } from './Login';

type AuthState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'anon'; expired: boolean }
  | { status: 'authed'; user: AdminUser };

const NAV_ITEMS = [
  { to: '/admin/overview', label: 'Vue d’ensemble', icon: LayoutDashboard, key: 'overview' },
  { to: '/admin/visitors', label: 'Visiteurs', icon: Users, key: 'visitors' },
  { to: '/admin/messages', label: 'Messages', icon: Inbox, key: 'messages' },
  { to: '/admin/content', label: 'Contenus', icon: Layers, key: 'content' },
  { to: '/admin/settings', label: 'Réglages', icon: SettingsIcon, key: 'settings' },
] as const;

const PAGE_TITLES: Record<string, string> = {
  overview: 'Vue d’ensemble',
  visitors: 'Visiteurs',
  messages: 'Messages',
  content: 'Contenus',
  settings: 'Réglages',
};

export default function AdminApp() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });
  const [pulse, setPulse] = useState<PulseData | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();

  const checkSession = useCallback(async () => {
    setAuth({ status: 'loading' });
    try {
      const result = await adminApi<{ user: AdminUser }>('/me');
      setAuth({ status: 'authed', user: result.user });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuth({ status: 'anon', expired: false });
        return;
      }
      setAuth({
        status: 'error',
        message: errorMessage(error, 'Impossible de joindre le serveur du portfolio.'),
      });
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    const onUnauthorized = () => {
      setAuth((previous) => (previous.status === 'authed' ? { status: 'anon', expired: true } : previous));
    };
    window.addEventListener(ADMIN_UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(ADMIN_UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const isAuthed = auth.status === 'authed';

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isAuthed) {
      setPulse(null);
      return;
    }
    let cancelled = false;
    const fetchPulse = async () => {
      try {
        const result = await adminApi<PulseData>('/pulse');
        if (!cancelled) setPulse(result);
      } catch {
        // Le prochain cycle réessaiera ; une session expirée déclenche l’événement global.
      }
    };
    void fetchPulse();
    const timer = window.setInterval(() => void fetchPulse(), 20000);
    const onPulseEvent = () => void fetchPulse();
    window.addEventListener(ADMIN_PULSE_EVENT, onPulseEvent);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(ADMIN_PULSE_EVENT, onPulseEvent);
    };
  }, [isAuthed]);

  useEffect(() => {
    const segment = location.pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'overview';
    const label = PAGE_TITLES[segment] ?? 'Administration';
    document.title = `${label} · Administration · Enock J. Mignanwande`;
  }, [location.pathname]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminLogout();
    } finally {
      setPulse(null);
      setLoggingOut(false);
      setNavOpen(false);
      setAuth({ status: 'anon', expired: false });
    }
  };

  const handleUserUpdated = (user: AdminUser) => {
    setAuth((previous) => (previous.status === 'authed' ? { ...previous, user } : previous));
  };

  if (auth.status === 'loading') {
    return (
      <div className="adm-boot" role="status" aria-live="polite">
        <div className="adm-boot__mark">
          EMJ<sup>©</sup>
        </div>
        <p className="adm-boot__text">Ouverture de l’espace d’administration…</p>
        <span className="adm-boot__bar" aria-hidden="true">
          <i />
        </span>
      </div>
    );
  }

  if (auth.status === 'error') {
    return (
      <div className="adm-boot adm-boot--error" role="alert">
        <span className="adm-boot__icon" aria-hidden="true">
          <AlertTriangle size={26} />
        </span>
        <h1 className="adm-boot__title">Serveur injoignable</h1>
        <p className="adm-boot__text">{auth.message}</p>
        <div className="adm-boot__actions">
          <button type="button" className="adm-btn adm-btn--primary adm-btn--md" onClick={() => void checkSession()}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Réessayer</span>
          </button>
          <a href="/" className="adm-btn adm-btn--ghost adm-btn--md">
            <span>Retour au portfolio</span>
          </a>
        </div>
      </div>
    );
  }

  if (auth.status === 'anon') {
    return <Login expired={auth.expired} onSuccess={(user) => setAuth({ status: 'authed', user })} />;
  }

  const unread = pulse?.unreadMessages ?? 0;
  const liveCount = pulse?.live ?? 0;

  return (
    <ToastProvider>
      <a className="skip-link" href="#adm-main">
        Aller au contenu
      </a>
      <div className={`adm-shell ${navOpen ? 'is-nav-open' : ''}`}>
        <button
          type="button"
          className="adm-sidebar-overlay"
          aria-label="Fermer le menu"
          tabIndex={navOpen ? 0 : -1}
          onClick={() => setNavOpen(false)}
        />

        <aside className="adm-sidebar" id="adm-sidebar" aria-label="Navigation de l’administration">
          <div className="adm-sidebar__head">
            <Link to="/admin/overview" className="adm-sidebar__brand">
              <span className="adm-sidebar__mark">
                EMJ<sup>©</sup>
              </span>
              <span className="adm-sidebar__brand-text">
                <strong>Administration</strong>
                <small>Portfolio · BIG 2027</small>
              </span>
            </Link>
            <button type="button" className="adm-sidebar__close" onClick={() => setNavOpen(false)} aria-label="Fermer le menu">
              <X size={19} aria-hidden="true" />
            </button>
          </div>

          <Link to="/admin/visitors" className="adm-pulse-card">
            <div className="adm-pulse-card__head">
              <span className="adm-pulse-card__label">
                <i className={`adm-live-dot ${liveCount > 0 ? 'is-beating' : ''}`} aria-hidden="true" />
                En direct
              </span>
              <strong>{liveCount}</strong>
            </div>
            <p className="adm-pulse-card__text">
              {liveCount > 0
                ? `${liveCount} visiteur${liveCount > 1 ? 's' : ''} actif${liveCount > 1 ? 's' : ''} sur le site.`
                : 'Aucun visiteur actif ces 2 dernières minutes.'}
            </p>
            <span className="adm-pulse-card__foot">
              Voir les visiteurs en direct
              <ArrowUpRight size={13} aria-hidden="true" />
            </span>
          </Link>

          <nav className="adm-nav" aria-label="Rubriques">
            <p className="adm-nav__label">Pilotage</p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const badge = item.key === 'messages' && unread > 0 ? unread : null;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `adm-nav__link ${isActive ? 'is-active' : ''}`}
                >
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />
                  <span className="adm-nav__text">{item.label}</span>
                  {badge !== null ? (
                    <span className="adm-nav__badge" aria-label={`${badge} message${badge > 1 ? 's' : ''} non lu${badge > 1 ? 's' : ''}`}>
                      {badge > 99 ? '99+' : badge}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="adm-sidebar__spacer" />

          <div className="adm-sidebar__foot">
            <a href="/" className="adm-sidebar__site" target="_blank" rel="noreferrer">
              <ExternalLink size={15} aria-hidden="true" />
              Voir le portfolio
            </a>
            <div className="adm-sidebar__user">
              <Avatar label={auth.user.name} seed={auth.user.email} size="md" />
              <div className="adm-sidebar__user-text">
                <strong>{auth.user.name}</strong>
                <span title={auth.user.email}>{auth.user.email}</span>
              </div>
            </div>
            <button type="button" className="adm-sidebar__logout" onClick={() => void handleLogout()} disabled={loggingOut}>
              <LogOut size={16} aria-hidden="true" />
              <span>{loggingOut ? 'Déconnexion…' : 'Se déconnecter'}</span>
            </button>
          </div>
        </aside>

        <div className="adm-main">
          <header className="adm-topbar">
            <button
              type="button"
              className="adm-topbar__menu"
              onClick={() => setNavOpen(true)}
              aria-label="Ouvrir le menu"
              aria-controls="adm-sidebar"
              aria-expanded={navOpen}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <Link to="/admin/overview" className="adm-topbar__brand">
              <span className="adm-topbar__chip">EMJ</span>
              <span>Administration</span>
            </Link>
            <div className="adm-topbar__status">
              {liveCount > 0 ? (
                <span className="adm-topbar__live" title="Visiteurs en direct">
                  <i className="adm-live-dot is-beating" aria-hidden="true" />
                  {liveCount}
                </span>
              ) : null}
              <Link
                to="/admin/messages"
                className="adm-topbar__unread"
                aria-label={unread > 0 ? `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}` : 'Messages'}
              >
                <Inbox size={18} aria-hidden="true" />
                {unread > 0 ? <span>{unread > 99 ? '99+' : unread}</span> : null}
              </Link>
            </div>
          </header>

          <main id="adm-main" className="adm-content" tabIndex={-1}>
            <Routes>
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<Overview />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="messages" element={<Messages />} />
              <Route path="content" element={<Content />} />
              <Route path="settings" element={<Settings user={auth.user} onUserUpdated={handleUserUpdated} />} />
              <Route path="*" element={<Navigate to="overview" replace />} />
            </Routes>
          </main>

          <footer className="adm-footer">
            <span>© {new Date().getFullYear()} Enock J. Mignanwande · BIG 2027</span>
            <span>Mesure first-party · Sans cookies publicitaires</span>
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}