import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowUpRight,
  Check,
  Download,
  Inbox,
  MailOpen,
  RefreshCw,
  Reply,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { MessageListResponse, MessageRow, MessageStatus } from '../../../shared/types';
import { formatDateTime, formatNumber, relativeTime } from '../../lib/format';
import { useNow } from '../../lib/hooks';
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
  messageStatusLabel,
  useDebouncedValue,
  useToast,
} from '../ui';

type StatusFilter = 'all' | MessageStatus;

const TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tous' },
  { value: 'new', label: 'Nouveaux' },
  { value: 'read', label: 'Lus' },
  { value: 'replied', label: 'Répondus' },
  { value: 'archived', label: 'Archivés' },
];

const LIMIT = 12;

function messageSubject(message: MessageRow): string {
  return message.subject || '(Sans sujet)';
}

function messagePreview(message: MessageRow): string {
  return message.message.replace(/\s+/g, ' ').trim();
}

export function Messages() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 350);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MessageListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const raw = searchParams.get('open');
    const parsed = raw ? Number(raw) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  });
  const [detail, setDetail] = useState<MessageRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailKey, setDetailKey] = useState(0);
  const [updating, setUpdating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const now = useNow(30000);

  const openParam = searchParams.get('open');
  useEffect(() => {
    if (!openParam) return;
    const parsed = Number(openParam);
    if (Number.isInteger(parsed) && parsed > 0) setSelectedId(parsed);
  }, [openParam]);

  const refreshList = useCallback(() => setReloadKey((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      status,
      q: debouncedQuery.trim(),
      page: String(page),
      limit: String(LIMIT),
    });
    adminApi<MessageListResponse>(`/messages?${params.toString()}`)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError('');
        if (result.items.length === 0 && page > 1 && result.total > 0) {
          setPage(Math.max(1, Math.ceil(result.total / result.limit)));
        }
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, 'Impossible de charger les messages.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, debouncedQuery, page, reloadKey]);

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null);
      setDetailError('');
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError('');
    adminApi<MessageRow>(`/messages/${selectedId}`)
      .then((result) => {
        if (cancelled) return;
        setDetail(result);
      })
      .catch((caught) => {
        if (cancelled) return;
        setDetail(null);
        setDetailError(errorMessage(caught, 'Impossible de charger ce message.'));
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, detailKey]);

  const selectMessage = useCallback(
    (id: number | null) => {
      setSelectedId(id);
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (id === null) next.delete('open');
          else next.set('open', String(id));
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const applyStatus = useCallback(
    async (id: number, nextStatus: MessageStatus, options: { silent?: boolean; successMessage?: string } = {}) => {
      const result = await adminApi<MessageRow>(`/messages/${id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setDetail((previous) => (previous && previous.id === id ? result : previous));
      setData((previous) =>
        previous
          ? { ...previous, items: previous.items.map((item) => (item.id === id ? result : item)) }
          : previous
      );
      refreshList();
      requestPulseRefresh();
      if (!options.silent) {
        notify(options.successMessage ?? `Message marqué comme « ${messageStatusLabel(nextStatus).toLowerCase()} ».`, 'success');
      }
    },
    [notify, refreshList]
  );

  const autoReadRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (!detail || detail.status !== 'new' || autoReadRef.current.has(detail.id)) return;
    autoReadRef.current.add(detail.id);
    applyStatus(detail.id, 'read', { silent: true }).catch(() => {
      // Le message reste simplement « nouveau » si la mise à jour échoue.
    });
  }, [detail, applyStatus]);

  const handleStatus = async (nextStatus: MessageStatus) => {
    if (!detail || updating) return;
    setUpdating(true);
    try {
      await applyStatus(detail.id, nextStatus);
    } catch (caught) {
      notify(errorMessage(caught, 'Impossible de mettre à jour le message.'), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const handleReply = () => {
    if (!detail) return;
    const subject = encodeURIComponent(`Re: ${messageSubject(detail)}`);
    window.location.href = `mailto:${detail.email}?subject=${subject}`;
    if (detail.status !== 'replied') {
      void applyStatus(detail.id, 'replied', { successMessage: 'Message marqué comme répondu.' }).catch(() => {
        notify('Le client e-mail s’est ouvert, mais le statut n’a pas pu être mis à jour.', 'info');
      });
    }
  };

  const handleDelete = async () => {
    if (!detail || deleting) return;
    setDeleting(true);
    try {
      await adminApi<void>(`/messages/${detail.id}`, { method: 'DELETE' });
      notify('Message supprimé définitivement.', 'success');
      setConfirmDelete(false);
      selectMessage(null);
      refreshList();
      requestPulseRefresh();
    } catch (caught) {
      notify(errorMessage(caught, 'Suppression impossible.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await adminDownload('/messages/export', 'messages.csv');
      notify('Export CSV des messages téléchargé.', 'success');
    } catch (caught) {
      notify(errorMessage(caught, 'L’export a échoué.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const counts = data?.counts;
  const items = data?.items ?? [];
  const hasFilters = status !== 'all' || query.trim() !== '';

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Relation"
        title="Messages"
        description="Toutes les demandes envoyées depuis le formulaire de contact du portfolio. Ouvrir un message le marque comme lu ; vous pouvez ensuite le suivre, y répondre ou l’archiver."
        actions={
          <>
            <ActionButton
              variant="ghost"
              icon={<Download size={16} aria-hidden="true" />}
              onClick={() => void handleExport()}
              loading={exporting}
              title="Exporter tous les messages au format CSV"
            >
              Exporter CSV
            </ActionButton>
            <button
              type="button"
              className="adm-icon-btn"
              onClick={refreshList}
              disabled={loading}
              aria-label="Actualiser les messages"
              title="Actualiser"
            >
              <RefreshCw size={17} className={loading && data ? 'spin' : ''} aria-hidden="true" />
            </button>
          </>
        }
      />

      <section className="adm-card adm-toolbar-card" aria-label="Filtres des messages">
        <div className="adm-inbox-tabs" role="tablist" aria-label="Statut des messages">
          {TABS.map((tab) => {
            const count = counts ? counts[tab.value] : null;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={status === tab.value}
                className={`adm-inbox-tab ${status === tab.value ? 'is-active' : ''} ${tab.value === 'new' && count ? 'has-unread' : ''}`}
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
              >
                <span>{tab.label}</span>
                {count !== null ? <b>{formatNumber(count)}</b> : null}
              </button>
            );
          })}
        </div>
        <div className="adm-toolbar adm-toolbar--messages">
          <div className="adm-search adm-search--grow">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="adm-search__input"
              placeholder="Nom, e-mail, entreprise, sujet, contenu…"
              aria-label="Rechercher un message"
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
          <p className="adm-toolbar__count">
            <strong>{data ? formatNumber(data.total) : '—'}</strong> message{(data?.total ?? 0) > 1 ? 's' : ''}
          </p>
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

      <div className={`adm-inbox ${selectedId !== null ? 'has-selection' : ''}`}>
        <section className={`adm-card adm-inbox__list ${loading && data ? 'is-loading' : ''}`} aria-label="Liste des messages">
          {loading && !data ? (
            <Spinner label="Chargement de la boîte de réception…" />
          ) : error && !data ? (
            <ErrorPanel message={error} onRetry={refreshList} />
          ) : data && items.length === 0 ? (
            <div className="adm-empty-wrap">
              <EmptyState
                icon={<Inbox size={24} aria-hidden="true" />}
                title="Aucun message"
                text={
                  hasFilters
                    ? 'Aucun message ne correspond à ces critères. Essayez un autre statut ou effacez la recherche.'
                    : 'Les messages envoyés depuis le formulaire de contact du portfolio arriveront ici automatiquement.'
                }
              />
              {hasFilters ? (
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStatus('all');
                    setQuery('');
                    setPage(1);
                  }}
                >
                  Réinitialiser les filtres
                </ActionButton>
              ) : null}
            </div>
          ) : data ? (
            <>
              <ul className="adm-msg-list">
                {items.map((message) => {
                  const selected = selectedId === message.id;
                  return (
                    <li key={message.id}>
                      <button
                        type="button"
                        className={`adm-msg-item ${selected ? 'is-selected' : ''} ${message.status === 'new' ? 'is-new' : ''}`}
                        onClick={() => selectMessage(message.id)}
                        aria-pressed={selected}
                      >
                        <Avatar label={message.name} seed={message.email} size="md" />
                        <span className="adm-msg-item__body">
                          <span className="adm-msg-item__top">
                            <strong>{message.name}</strong>
                            <span className="adm-msg-item__time" title={formatDateTime(message.createdAt)}>
                              {relativeTime(message.createdAt, now.getTime())}
                            </span>
                          </span>
                          <span className="adm-msg-item__subject">
                            {message.status === 'new' ? <i className="adm-unread-dot" aria-label="Non lu" /> : null}
                            {messageSubject(message)}
                          </span>
                          <span className="adm-msg-item__preview">{messagePreview(message)}</span>
                          <span className="adm-msg-item__meta">
                            <MessageStatusBadge status={message.status} />
                            {message.company ? <span className="adm-msg-item__company">{message.company}</span> : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Pagination page={data.page} total={data.total} limit={data.limit} unit="messages" onChange={(nextPage) => setPage(nextPage)} />
            </>
          ) : null}
        </section>

        <section className="adm-card adm-inbox__reader" aria-label="Message sélectionné" aria-live="polite">
          {selectedId === null ? (
            <div className="adm-reader-empty">
              <span className="adm-reader-empty__icon" aria-hidden="true">
                <MailOpen size={26} />
              </span>
              <h2>Sélectionnez un message</h2>
              <p>Choisissez une conversation dans la liste pour lire son contenu, changer son statut ou y répondre.</p>
            </div>
          ) : detailLoading && !detail ? (
            <Spinner label="Ouverture du message…" />
          ) : detailError && !detail ? (
            <ErrorPanel message={detailError} onRetry={() => setDetailKey((value) => value + 1)} />
          ) : detail ? (
            <MessageReader
              message={detail}
              updating={updating}
              onClose={() => selectMessage(null)}
              onStatus={(nextStatus) => void handleStatus(nextStatus)}
              onReply={handleReply}
              onDelete={() => setConfirmDelete(true)}
              nowMs={now.getTime()}
            />
          ) : (
            <Spinner label="Ouverture du message…" />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        eyebrow="Suppression définitive"
        title="Supprimer ce message ?"
        confirmLabel="Supprimer le message"
        danger
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
      >
        <p>
          Le message de <strong>{detail?.name ?? 'cet expéditeur'}</strong> ({detail ? messageSubject(detail) : 'sans sujet'}) sera définitivement supprimé de la boîte de réception.
        </p>
        <p className="adm-confirm__note">
          La fiche visiteur associée est conservée, mais le message n’y apparaîtra plus. Cette action est irréversible.
        </p>
      </ConfirmDialog>
    </div>
  );
}
interface MessageReaderProps {
  message: MessageRow;
  updating: boolean;
  onClose: () => void;
  onStatus: (status: MessageStatus) => void;
  onReply: () => void;
  onDelete: () => void;
  nowMs: number;
}

function MessageReader({ message, updating, onClose, onStatus, onReply, onDelete, nowMs }: MessageReaderProps) {
  return (
    <article className="adm-reader">
      <header className="adm-reader__head">
        <div className="adm-reader__head-top">
          <MessageStatusBadge status={message.status} />
          <span className="adm-reader__date" title={formatDateTime(message.createdAt)}>
            {relativeTime(message.createdAt, nowMs)} · {formatDateTime(message.createdAt)}
          </span>
          <button type="button" className="adm-icon-btn adm-icon-btn--sm adm-reader__close" onClick={onClose} aria-label="Fermer le message">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <h2 className="adm-reader__subject">{messageSubject(message)}</h2>
        <div className="adm-reader__sender">
          <Avatar label={message.name} seed={message.email} size="md" />
          <div className="adm-reader__sender-text">
            <strong>{message.name}</strong>
            <a href={`mailto:${message.email}`}>{message.email}</a>
          </div>
        </div>
      </header>

      <dl className="adm-reader__meta">
        {message.company ? (
          <div>
            <dt>Structure</dt>
            <dd>{message.company}</dd>
          </div>
        ) : null}
        <div>
          <dt>Reçu le</dt>
          <dd>{formatDateTime(message.createdAt)}</dd>
        </div>
        {message.readAt ? (
          <div>
            <dt>Lu le</dt>
            <dd>{formatDateTime(message.readAt)}</dd>
          </div>
        ) : null}
        {message.repliedAt ? (
          <div>
            <dt>Répondu le</dt>
            <dd>{formatDateTime(message.repliedAt)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Origine</dt>
          <dd>
            {message.visitorId ? (
              <Link to={`/admin/visitors?open=${message.visitorId}`} className="adm-link adm-link--sm">
                <User size={13} aria-hidden="true" />
                Voir la fiche visiteur
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            ) : (
              'Formulaire de contact'
            )}
          </dd>
        </div>
      </dl>

      <div className="adm-reader__body">
        <p>{message.message}</p>
      </div>

      <footer className="adm-reader__actions">
        <div className="adm-reader__actions-main">
          <ActionButton
            icon={<Reply size={16} aria-hidden="true" />}
            onClick={onReply}
            disabled={updating}
            title={`Répondre par e-mail à ${message.email}`}
          >
            Répondre par e-mail
          </ActionButton>
          {message.status === 'new' ? (
            <ActionButton variant="ghost" icon={<MailOpen size={16} aria-hidden="true" />} onClick={() => onStatus('read')} loading={updating}>
              Marquer comme lu
            </ActionButton>
          ) : null}
          {message.status !== 'replied' && message.status !== 'new' ? (
            <ActionButton variant="ghost" icon={<Check size={16} aria-hidden="true" />} onClick={() => onStatus('replied')} disabled={updating}>
              Marquer comme répondu
            </ActionButton>
          ) : null}
          {message.status === 'read' || message.status === 'replied' ? (
            <ActionButton variant="ghost" icon={<RotateCcw size={16} aria-hidden="true" />} onClick={() => onStatus('new')} disabled={updating}>
              Marquer comme non lu
            </ActionButton>
          ) : null}
          {message.status === 'archived' ? (
            <ActionButton variant="ghost" icon={<MailOpen size={16} aria-hidden="true" />} onClick={() => onStatus('read')} loading={updating}>
              Restaurer dans la boîte
            </ActionButton>
          ) : null}
        </div>
        <div className="adm-reader__actions-side">
          {message.status !== 'archived' ? (
            <ActionButton variant="ghost" icon={<Archive size={16} aria-hidden="true" />} onClick={() => onStatus('archived')} disabled={updating}>
              Archiver
            </ActionButton>
          ) : null}
          <ActionButton variant="danger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={onDelete} disabled={updating}>
            Supprimer
          </ActionButton>
        </div>
      </footer>
    </article>
  );
}