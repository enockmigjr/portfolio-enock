import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronRight,
  Download,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { VisitorDetail, VisitorListResponse } from '../../../shared/types';
import { formatDateTime, formatDuration, formatNumber, relativeTime } from '../../lib/format';
import { useLockBodyScroll, useNow } from '../../lib/hooks';
import { adminApi, adminDownload, errorMessage, requestPulseRefresh } from '../adminApi';
import {
  ActionButton,
  Avatar,
  ConfirmDialog,
  EmptyState,
  ErrorPanel,
  MessageStatusBadge,
  PageHeader,
  Pagination,
  Spinner,
  shortId,
  useDebouncedValue,
  useToast,
} from '../ui';

type VisitorStatus = 'all' | 'identified' | 'anonymous';
type Notify = (message: string, tone?: 'success' | 'error' | 'info') => void;

const PERIOD_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 7, label: '7 jours' },
  { value: 30, label: '30 jours' },
  { value: 90, label: '90 jours' },
  { value: 3650, label: 'Tout' },
];

const STATUS_OPTIONS: Array<{ value: VisitorStatus; label: string }> = [
  { value: 'all', label: 'Tous' },
  { value: 'identified', label: 'Identifiés' },
  { value: 'anonymous', label: 'Anonymes' },
];

const LIMIT = 10;

const EVENT_LABELS: Record<string, string> = {
  cv_download: 'Téléchargement du CV',
  contact_click: 'Clic sur le contact',
  project_view: 'Ouverture d’un chantier',
  email_click: 'Clic e-mail',
  phone_click: 'Clic téléphone',
};

const timeFormatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function timeOnly(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : timeFormatter.format(date);
}

function visitorLabel(visitor: { id: string; name: string; email: string }): string {
  if (!visitor.email) return `Visiteur #${shortId(visitor.id)}`;
  return visitor.name || visitor.email;
}

function visitorPlace(visitor: { city: string; country: string }): string {
  return [visitor.city, visitor.country].filter(Boolean).join(', ');
}

export function Visitors() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [period, setPeriod] = useState(30);
  const [status, setStatus] = useState<VisitorStatus>('all');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 350);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<VisitorListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('open'));
  const [exporting, setExporting] = useState(false);
  const now = useNow(30000);

  const openParam = searchParams.get('open');
  useEffect(() => {
    if (openParam) setSelectedId(openParam);
  }, [openParam]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      period: String(period),
      status,
      q: debouncedQuery.trim(),
      page: String(page),
      limit: String(LIMIT),
    });
    adminApi<VisitorListResponse>(`/visitors?${params.toString()}`)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError('');
        if (result.items.length === 0 && page > 1 && result.total > 0) {
          setPage(Math.max(1, Math.ceil(result.total / result.limit)));
        }
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, 'Impossible de charger les visiteurs.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period, status, debouncedQuery, page, reloadKey]);

  const closeDrawer = useCallback(() => {
    setSelectedId(null);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('open');
        return next;
      },
      { replace: true }
    );
  }, [setSearchParams]);

  const refreshList = useCallback(() => setReloadKey((value) => value + 1), []);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await adminDownload('/visitors/export', 'visiteurs.csv');
      notify('Export CSV des visiteurs téléchargé.', 'success');
    } catch (caught) {
      notify(errorMessage(caught, 'L’export a échoué.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setPeriod(30);
    setStatus('all');
    setQuery('');
    setPage(1);
  };

  const handleNoteUpdated = useCallback((visitorId: string, note: string) => {
    setData((previous) =>
      previous
        ? { ...previous, items: previous.items.map((item) => (item.id === visitorId ? { ...item, note } : item)) }
        : previous
    );
  }, []);

  const hasFilters = period !== 30 || status !== 'all' || query.trim() !== '';
  const items = data?.items ?? [];

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Audience"
        title="Visiteurs"
        description="Chaque fiche retrace le parcours réel d’un visiteur : pages vues, durée, source, appareil et localisation estimée. L’identité n’est renseignée que lorsque la personne vous contacte."
        actions={
          <>
            <ActionButton
              variant="ghost"
              icon={<Download size={16} aria-hidden="true" />}
              onClick={() => void handleExport()}
              loading={exporting}
              title="Exporter tous les visiteurs au format CSV"
            >
              Exporter CSV
            </ActionButton>
            <button
              type="button"
              className="adm-icon-btn"
              onClick={refreshList}
              disabled={loading}
              aria-label="Actualiser la liste des visiteurs"
              title="Actualiser"
            >
              <RefreshCw size={17} className={loading && data ? 'spin' : ''} aria-hidden="true" />
            </button>
          </>
        }
      />

      <section className="adm-card adm-toolbar-card" aria-label="Filtres des visiteurs">
        <div className="adm-toolbar">
          <div className="adm-toolbar__group">
            <span className="adm-toolbar__label">Période</span>
            <div className="adm-segmented" role="group" aria-label="Période">
              {PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`adm-segmented__btn ${period === option.value ? 'is-active' : ''}`}
                  aria-pressed={period === option.value}
                  onClick={() => {
                    setPeriod(option.value);
                    setPage(1);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="adm-toolbar__group">
            <span className="adm-toolbar__label">Statut</span>
            <div className="adm-segmented" role="group" aria-label="Statut d’identification">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`adm-segmented__btn ${status === option.value ? 'is-active' : ''}`}
                  aria-pressed={status === option.value}
                  onClick={() => {
                    setStatus(option.value);
                    setPage(1);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="adm-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="adm-search__input"
              placeholder="Nom, e-mail, entreprise, ville…"
              aria-label="Rechercher un visiteur"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
            {query ? (
              <button
                type="button"
                className="adm-search__clear"
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
                aria-label="Effacer la recherche"
              >
                <X size={15} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="adm-list-meta">
          <p>
            <strong>{data ? formatNumber(data.total) : '—'}</strong> visiteur{(data?.total ?? 0) > 1 ? 's' : ''} correspondant aux filtres
          </p>
          <span className={`adm-live-pill ${data && data.liveCount > 0 ? 'is-live' : ''}`}>
            <i className={`adm-live-dot ${data && data.liveCount > 0 ? 'is-beating' : ''}`} aria-hidden="true" />
            {data ? (data.liveCount > 0 ? `${data.liveCount} en direct` : 'Aucun visiteur en direct') : 'Signal en direct…'}
          </span>
        </div>
      </section>

      {error && data ? (
        <div className="adm-inline-error" role="alert">
          <span>{error}</span>
          <button type="button" className="adm-link-btn" onClick={refreshList}>
            Réessayer
          </button>
        </div>
      ) : null}

      <section className={`adm-card adm-table-card ${loading && data ? 'is-loading' : ''}`} aria-label="Liste des visiteurs">
        {loading && !data ? (
          <Spinner label="Chargement des visiteurs…" />
        ) : error && !data ? (
          <ErrorPanel message={error} onRetry={refreshList} />
        ) : data && items.length === 0 ? (
          <div className="adm-empty-wrap">
            <EmptyState
              icon={<Users size={24} aria-hidden="true" />}
              title="Aucun visiteur trouvé"
              text={
                hasFilters
                  ? 'Aucun visiteur ne correspond à ces filtres. Élargissez la période ou réinitialisez la recherche.'
                  : 'Les visites du portfolio apparaîtront ici dès qu’elles seront mesurées.'
              }
            />
            {hasFilters ? (
              <ActionButton variant="ghost" size="sm" onClick={resetFilters}>
                Réinitialiser les filtres
              </ActionButton>
            ) : null}
          </div>
        ) : data ? (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table adm-visitors-table">
                <thead>
                  <tr>
                    <th scope="col">Visiteur</th>
                    <th scope="col">Localisation</th>
                    <th scope="col">Appareil</th>
                    <th scope="col">Source</th>
                    <th scope="col">Activité</th>
                    <th scope="col">Statut</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((visitor) => {
                    const label = visitorLabel(visitor);
                    const place = visitorPlace(visitor);
                    return (
                      <tr key={visitor.id} className={visitor.isLive ? 'is-live' : ''}>
                        <td>
                          <button type="button" className="adm-person" onClick={() => setSelectedId(visitor.id)}>
                            <Avatar label={label} seed={visitor.email || visitor.id} size="sm" />
                            <span className="adm-person__text">
                              <strong>
                                {label}
                                {visitor.isLive ? <i className="adm-live-dot is-beating" title="En direct" aria-label="En direct" /> : null}
                              </strong>
                              <small>
                                {visitor.email || `ID ${shortId(visitor.id)}`}
                                {visitor.company ? ` · ${visitor.company}` : ''}
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <span className="adm-cell-main">{place || '—'}</span>
                          {visitor.timezone ? <small className="adm-cell-sub">{visitor.timezone}</small> : null}
                        </td>
                        <td>
                          <span className="adm-cell-main">{visitor.device || '—'}</span>
                          {visitor.browser || visitor.os ? (
                            <small className="adm-cell-sub">{[visitor.browser, visitor.os].filter(Boolean).join(' · ')}</small>
                          ) : null}
                        </td>
                        <td>
                          <span className="adm-cell-main">{visitor.source || 'Direct'}</span>
                          {visitor.referrer ? (
                            <small className="adm-cell-sub adm-cell-sub--truncate" title={visitor.referrer}>
                              {visitor.referrer}
                            </small>
                          ) : null}
                        </td>
                        <td>
                          <span className="adm-cell-main">
                            {formatNumber(visitor.visitsCount)} visite{visitor.visitsCount > 1 ? 's' : ''} · {formatNumber(visitor.pageviewsCount)} page
                            {visitor.pageviewsCount > 1 ? 's' : ''}
                          </span>
                          <small className="adm-cell-sub">{relativeTime(visitor.lastSeen, now.getTime())}</small>
                        </td>
                        <td>
                          <span className={`adm-badge ${visitor.email ? 'adm-badge--identified' : 'adm-badge--anonymous'}`}>
                            {visitor.email ? 'Identifié' : 'Anonyme'}
                          </span>
                        </td>
                        <td className="adm-table__action">
                          <button
                            type="button"
                            className="adm-icon-btn adm-icon-btn--sm"
                            onClick={() => setSelectedId(visitor.id)}
                            aria-label={`Ouvrir la fiche de ${label}`}
                          >
                            <ChevronRight size={17} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              total={data.total}
              limit={data.limit}
              unit="visiteurs"
              onChange={(nextPage) => setPage(nextPage)}
            />
          </>
        ) : null}
      </section>

      {selectedId ? (
        <VisitorDrawer
          visitorId={selectedId}
          notify={notify}
          onClose={closeDrawer}
          onNoteUpdated={handleNoteUpdated}
          onDeleted={() => {
            closeDrawer();
            refreshList();
            requestPulseRefresh();
          }}
        />
      ) : null}
    </div>
  );
}
interface VisitorDrawerProps {
  visitorId: string;
  notify: Notify;
  onClose: () => void;
  onDeleted: () => void;
  onNoteUpdated: (visitorId: string, note: string) => void;
}

function VisitorDrawer({ visitorId, notify, onClose, onDeleted, onNoteUpdated }: VisitorDrawerProps) {
  const [detail, setDetail] = useState<VisitorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadKey, setLoadKey] = useState(0);
  const [note, setNote] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const confirmOpenRef = useRef(false);
  const now = useNow(15000);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    confirmOpenRef.current = confirmDelete;
  }, [confirmDelete]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    adminApi<VisitorDetail>(`/visitors/${visitorId}`)
      .then((result) => {
        if (cancelled) return;
        setDetail(result);
        setNote(result.note);
        setSavedNote(result.note);
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, 'Impossible de charger la fiche visiteur.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visitorId, loadKey]);

  useLockBodyScroll(true);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => closeButtonRef.current?.focus({ preventScroll: true }), 40);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmOpenRef.current) {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  const dirty = note !== savedNote;

  const handleSaveNote = async () => {
    if (!detail || savingNote || !dirty) return;
    setSavingNote(true);
    try {
      const result = await adminApi<{ ok: boolean; note: string }>(`/visitors/${visitorId}`, {
        method: 'PATCH',
        body: { note },
      });
      setNote(result.note);
      setSavedNote(result.note);
      setDetail((previous) => (previous ? { ...previous, note: result.note } : previous));
      onNoteUpdated(visitorId, result.note);
      notify('Note enregistrée.', 'success');
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible d’enregistrer la note.'), 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!detail || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/visitors/${visitorId}`, { method: 'DELETE' });
      notify('Visiteur supprimé définitivement.', 'success');
      setConfirmDelete(false);
      onDeleted();
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
      setDeleting(false);
    }
  };

  const title = detail ? visitorLabel(detail) : 'Fiche visiteur';

  return createPortal(
    <div className="adm-drawer-root">
      <div
        className="adm-drawer__backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !deleting) onCloseRef.current();
        }}
      />
      <aside className="adm-drawer" role="dialog" aria-modal="true" aria-labelledby="adm-drawer-title" id="adm-visitor-drawer">
        <header className="adm-drawer__head">
          <div className="adm-drawer__head-copy">
            <p className="adm-eyebrow">Fiche visiteur</p>
            <h2 id="adm-drawer-title" className="adm-drawer__title">
              {title}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="adm-icon-btn"
            onClick={() => onCloseRef.current()}
            aria-label="Fermer la fiche visiteur"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="adm-drawer__body">
          {loading && !detail ? (
            <Spinner label="Chargement de la fiche…" />
          ) : error && !detail ? (
            <ErrorPanel message={error} onRetry={() => setLoadKey((value) => value + 1)} />
          ) : detail ? (
            <DrawerContent
              detail={detail}
              note={note}
              dirty={dirty}
              savingNote={savingNote}
              onNoteChange={setNote}
              onSaveNote={() => void handleSaveNote()}
              onRequestDelete={() => setConfirmDelete(true)}
              nowMs={now.getTime()}
            />
          ) : null}
        </div>
      </aside>

      <ConfirmDialog
        open={confirmDelete}
        eyebrow="Suppression définitive"
        title="Supprimer ce visiteur ?"
        confirmLabel="Supprimer le visiteur"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
      >
        <p>
          Toutes les données de navigation de <strong>{detail ? visitorLabel(detail) : 'ce visiteur'}</strong> seront supprimées : visites,
          pages vues, événements et note privée.
        </p>
        <p className="adm-confirm__note">
          Les messages éventuellement reçus sont conservés, mais ne seront plus rattachés à cette fiche. Cette action est irréversible.
        </p>
      </ConfirmDialog>
    </div>,
    document.body
  );
}
interface DrawerContentProps {
  detail: VisitorDetail;
  note: string;
  dirty: boolean;
  savingNote: boolean;
  onNoteChange: (value: string) => void;
  onSaveNote: () => void;
  onRequestDelete: () => void;
  nowMs: number;
}

function DrawerContent({ detail, note, dirty, savingNote, onNoteChange, onSaveNote, onRequestDelete, nowMs }: DrawerContentProps) {
  const label = visitorLabel(detail);
  const place = visitorPlace(detail);
  const facts: Array<{ label: string; value: string; sub?: string; title?: string }> = [
    {
      label: 'Localisation estimée',
      value: place || 'Indisponible',
      sub: detail.timezone || undefined,
    },
    {
      label: 'Appareil',
      value: detail.device || 'Inconnu',
      sub: [detail.browser, detail.os].filter(Boolean).join(' · ') || undefined,
    },
    {
      label: 'Source d’arrivée',
      value: detail.source || 'Direct',
      sub: detail.referrer || undefined,
      title: detail.referrer || undefined,
    },
    {
      label: 'Langue du navigateur',
      value: detail.language || 'Non renseignée',
    },
    {
      label: 'Première visite',
      value: formatDateTime(detail.firstSeen),
    },
    {
      label: 'Dernière activité',
      value: formatDateTime(detail.lastSeen),
      sub: `${relativeTime(detail.lastSeen, nowMs)}${detail.isLive ? ' · en direct' : ''}`,
    },
    {
      label: 'Identifié le',
      value: detail.identifiedAt ? formatDateTime(detail.identifiedAt) : 'Pas encore identifié',
    },
    {
      label: 'Volume mesuré',
      value: `${formatNumber(detail.visitsCount)} visite${detail.visitsCount > 1 ? 's' : ''}`,
      sub: `${formatNumber(detail.pageviewsCount)} page${detail.pageviewsCount > 1 ? 's' : ''} vue${detail.pageviewsCount > 1 ? 's' : ''}`,
    },
  ];

  return (
    <>
      <section className="adm-drawer__identity">
        <Avatar label={label} seed={detail.email || detail.id} size="lg" />
        <div className="adm-drawer__identity-text">
          <div className="adm-drawer__badges">
            <span className={`adm-badge ${detail.email ? 'adm-badge--identified' : 'adm-badge--anonymous'}`}>
              {detail.email ? 'Identifié' : 'Anonyme'}
            </span>
            {detail.isLive ? (
              <span className="adm-badge adm-badge--live">
                <i className="adm-live-dot is-beating" aria-hidden="true" />
                En direct
              </span>
            ) : null}
          </div>
          <p className="adm-drawer__id" title={detail.id}>
            Identifiant : <code>{detail.id}</code>
          </p>
          {detail.email ? (
            <p className="adm-drawer__contact">
              <a href={`mailto:${detail.email}`}>{detail.email}</a>
              {detail.company ? <span> · {detail.company}</span> : null}
            </p>
          ) : (
            <p className="adm-drawer__contact adm-drawer__contact--muted">
              Identité inconnue : ce visiteur n’a pas encore utilisé le formulaire de contact.
            </p>
          )}
        </div>
      </section>

      <dl className="adm-facts">
        {facts.map((fact) => (
          <div key={fact.label} className="adm-facts__item">
            <dt>{fact.label}</dt>
            <dd>
              <span title={fact.title}>{fact.value}</span>
              {fact.sub ? <small title={fact.sub}>{fact.sub}</small> : null}
            </dd>
          </div>
        ))}
      </dl>

      <section className="adm-drawer__block">
        <div className="adm-drawer__block-head">
          <h3>Note privée</h3>
          <span className="adm-field__count">{note.length}/1000</span>
        </div>
        <label htmlFor="adm-visitor-note" className="sr-only">
          Note privée sur le visiteur
        </label>
        <textarea
          id="adm-visitor-note"
          className="adm-textarea"
          rows={4}
          maxLength={1000}
          placeholder="Contexte, échange à venir, suite à donner… (visible uniquement dans l’administration)"
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
        />
        <div className="adm-drawer__block-actions">
          <span className="adm-field__hint">Visible uniquement dans l’administration.</span>
          <ActionButton
            size="sm"
            onClick={onSaveNote}
            disabled={!dirty}
            loading={savingNote}
            icon={<Save size={15} aria-hidden="true" />}
          >
            Enregistrer la note
          </ActionButton>
        </div>
      </section>

      {detail.messages.length > 0 ? (
        <section className="adm-drawer__block">
          <div className="adm-drawer__block-head">
            <h3>Messages envoyés</h3>
            <span className="adm-count-pill">{detail.messages.length}</span>
          </div>
          <ul className="adm-drawer__messages">
            {detail.messages.map((message) => (
              <li key={message.id}>
                <article className="adm-drawer-message">
                  <header className="adm-drawer-message__head">
                    <strong>{message.subject || '(Sans sujet)'}</strong>
                    <MessageStatusBadge status={message.status} />
                  </header>
                  <p className="adm-drawer-message__meta">
                    {formatDateTime(message.createdAt)}
                    {message.company ? ` · ${message.company}` : ''}
                  </p>
                  <p className="adm-drawer-message__body">{message.message}</p>
                  <Link to={`/admin/messages?open=${message.id}`} className="adm-link adm-link--sm">
                    Ouvrir dans la boîte de réception
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {detail.events.length > 0 ? (
        <section className="adm-drawer__block">
          <div className="adm-drawer__block-head">
            <h3>Actions suivies</h3>
            <span className="adm-count-pill">{detail.events.length}</span>
          </div>
          <ul className="adm-event-list">
            {detail.events.map((event) => (
              <li key={event.id}>
                <span className="adm-event-list__dot" aria-hidden="true" />
                <span className="adm-event-list__main">
                  <strong>{EVENT_LABELS[event.type] ?? event.type}</strong>
                  <small>
                    {event.path}
                    {event.label && event.label !== event.type ? ` · ${event.label}` : ''}
                  </small>
                </span>
                <span className="adm-event-list__time" title={formatDateTime(event.createdAt)}>
                  {relativeTime(event.createdAt, nowMs)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="adm-drawer__block">
        <div className="adm-drawer__block-head">
          <h3>Parcours de navigation</h3>
          <span className="adm-count-pill">
            {detail.visits.length} visite{detail.visits.length > 1 ? 's' : ''}
          </span>
        </div>
        {detail.visits.length === 0 ? (
          <p className="adm-muted-note">Aucune visite enregistrée pour ce visiteur.</p>
        ) : (
          <div className="adm-visits">
            {detail.visits.map((visit, index) => (
              <details key={visit.id} className="adm-visit" open={index === 0}>
                <summary className="adm-visit__summary">
                  <span className="adm-visit__index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="adm-visit__main">
                    <strong>{formatDateTime(visit.startedAt)}</strong>
                    <small>
                      {visit.landingPage} → {visit.exitPage} · {visit.source || 'Direct'}
                      {visit.campaign ? ` · ${visit.campaign}` : ''}
                    </small>
                  </span>
                  <span className="adm-visit__meta">
                    <strong>{formatDuration(visit.durationSeconds)}</strong>
                    <small>
                      {visit.pageviewsCount} page{visit.pageviewsCount > 1 ? 's' : ''}
                    </small>
                  </span>
                </summary>
                <div className="adm-visit__body">
                  {visit.pageviews.length === 0 ? (
                    <p className="adm-muted-note">Aucune page détaillée pour cette visite.</p>
                  ) : (
                    <ol className="adm-pv-list">
                      {visit.pageviews.map((pageview) => (
                        <li key={pageview.id}>
                          <span className="adm-pv-list__time">{timeOnly(pageview.createdAt)}</span>
                          <span className="adm-pv-list__main">
                            <strong>{pageview.path}</strong>
                            <small>{pageview.title || 'Sans titre'}</small>
                          </span>
                          <span className="adm-pv-list__duration">{formatDuration(pageview.durationSeconds)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  {(visit.medium || visit.campaign || visit.referrer) && (
                    <p className="adm-visit__extra">
                      {visit.medium ? `Medium : ${visit.medium}` : ''}
                      {visit.campaign ? ` · Campagne : ${visit.campaign}` : ''}
                      {visit.referrer ? ` · Référent : ${visit.referrer}` : ''}
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>

      <section className="adm-drawer__danger">
        <div>
          <h3>Supprimer ce visiteur</h3>
          <p>Efface définitivement sa fiche et tout son historique de navigation. Les messages reçus restent dans la boîte de réception.</p>
        </div>
        <ActionButton variant="danger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={onRequestDelete}>
          Supprimer
        </ActionButton>
      </section>
    </>
  );
}