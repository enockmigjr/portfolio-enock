import { useCallback, useEffect, useId, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Eye,
  Inbox,
  Mail,
  Minus,
  MousePointerClick,
  Radio,
  RefreshCw,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { OverviewData } from '../../../shared/types';
import { useNow } from '../../lib/hooks';
import {
  formatClock,
  formatDate,
  formatDelta,
  formatDuration,
  formatNumber,
  formatPercent,
  relativeTime,
} from '../../lib/format';
import { adminApi, errorMessage } from '../adminApi';
import { Avatar, EmptyState, ErrorPanel, MessageStatusBadge, PageHeader, Spinner, shortId } from '../ui';

const PERIODS = [7, 14, 30, 90] as const;

type SeriesPoint = OverviewData['series'][number];
type SeriesKey = 'visitors' | 'sessions' | 'pageviews';
type BreakdownItem = { label: string; count: number };

export function Overview() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const now = useNow(30000);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setData(null);
    adminApi<OverviewData>(`/overview?days=${days}`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((caught) => {
        if (!cancelled) setError(errorMessage(caught, 'Impossible de charger les statistiques.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, reloadKey]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      adminApi<OverviewData>(`/overview?days=${days}`)
        .then((result) => {
          setData(result);
          setError('');
        })
        .catch(() => {
          // Silencieux : le prochain cycle ou une action manuelle réessaiera.
        });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [days]);

  const refresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const result = await adminApi<OverviewData>(`/overview?days=${days}`);
      setData(result);
      setError('');
    } catch (caught) {
      setError(errorMessage(caught, 'Impossible d’actualiser les statistiques.'));
    } finally {
      setRefreshing(false);
    }
  }, [days, refreshing]);

  return (
    <div className="adm-page">
      <PageHeader
        eyebrow="Tableau de bord"
        title="Vue d’ensemble"
        description="L’activité réelle du portfolio, telle qu’elle est mesurée. Aucun chiffre n’est simulé : seules les visites et les messages enregistrés apparaissent ici."
        actions={
          <>
            <div className="adm-segmented" role="group" aria-label="Période d’analyse">
              {PERIODS.map((period) => (
                <button
                  key={period}
                  type="button"
                  className={`adm-segmented__btn ${days === period ? 'is-active' : ''}`}
                  aria-pressed={days === period}
                  onClick={() => setDays(period)}
                  title={`${period} derniers jours`}
                >
                  {period} j
                </button>
              ))}
            </div>
            <button
              type="button"
              className="adm-icon-btn"
              onClick={() => void refresh()}
              disabled={refreshing || loading}
              aria-label="Actualiser les statistiques"
              title="Actualiser les statistiques"
            >
              <RefreshCw size={17} className={refreshing ? 'spin' : ''} aria-hidden="true" />
            </button>
          </>
        }
      />

      {error && data ? (
        <div className="adm-inline-error" role="alert">
          <AlertCircle size={17} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="adm-link-btn" onClick={() => setReloadKey((value) => value + 1)}>
            Réessayer
          </button>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="adm-card adm-card--pad">
          <Spinner label="Chargement des statistiques…" />
        </div>
      ) : error && !data ? (
        <div className="adm-card adm-card--pad">
          <ErrorPanel message={error} onRetry={() => setReloadKey((value) => value + 1)} />
        </div>
      ) : data ? (
        <OverviewContent data={data} now={now} refreshing={refreshing} />
      ) : null}
    </div>
  );
}

function OverviewContent({ data, now, refreshing }: { data: OverviewData; now: Date; refreshing: boolean }) {
  const { kpis, previous } = data;
  const cards = [
    {
      key: 'visitors',
      label: 'Visiteurs uniques',
      value: kpis.visitors,
      delta: formatDelta(kpis.visitors, previous.visitors),
      icon: Users,
      tone: 'cobalt',
      hint: 'Personnes distinctes sur la période',
    },
    {
      key: 'sessions',
      label: 'Sessions',
      value: kpis.sessions,
      delta: formatDelta(kpis.sessions, previous.sessions),
      icon: MousePointerClick,
      tone: 'flame',
      hint: 'Visites commencées sur la période',
    },
    {
      key: 'pageviews',
      label: 'Pages vues',
      value: kpis.pageviews,
      delta: formatDelta(kpis.pageviews, previous.pageviews),
      icon: Eye,
      tone: 'acid',
      hint: 'Pages affichées au total',
    },
    {
      key: 'messages',
      label: 'Messages reçus',
      value: kpis.messages,
      delta: formatDelta(kpis.messages, previous.messages),
      icon: Mail,
      tone: 'ink',
      hint: 'Demandes envoyées via le formulaire',
    },
  ];

  const firstDate = data.series[0]?.date;
  const lastDate = data.series[data.series.length - 1]?.date;

  return (
    <>
      <div className="adm-kpi-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          const DeltaIcon = card.delta.direction === 'up' ? TrendingUp : card.delta.direction === 'down' ? TrendingDown : Minus;
          return (
            <article key={card.key} className={`adm-kpi adm-kpi--${card.tone}`}>
              <div className="adm-kpi__top">
                <span className="adm-kpi__icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={2} />
                </span>
                <span className="adm-kpi__label">{card.label}</span>
              </div>
              <p className="adm-kpi__value">{formatNumber(card.value)}</p>
              <div className="adm-kpi__foot">
                <span className={`adm-kpi__delta adm-kpi__delta--${card.delta.direction}`}>
                  <DeltaIcon size={13} aria-hidden="true" />
                  {card.delta.text}
                </span>
                <span className="adm-kpi__hint">vs période précédente</span>
              </div>
              <p className="adm-kpi__note">{card.hint}</p>
            </article>
          );
        })}
      </div>

      <div className="adm-substats">
        <div className="adm-substat">
          <span className="adm-substat__icon" aria-hidden="true">
            <Timer size={18} />
          </span>
          <div>
            <span className="adm-substat__label">Durée moyenne de visite</span>
            <strong className="adm-substat__value">{formatDuration(kpis.avgDurationSeconds)}</strong>
          </div>
        </div>
        <div className="adm-substat">
          <span className="adm-substat__icon" aria-hidden="true">
            <Target size={18} />
          </span>
          <div>
            <span className="adm-substat__label">Taux de conversion</span>
            <strong className="adm-substat__value">{formatPercent(kpis.conversionRate)}</strong>
            <span className="adm-substat__note">messages reçus / visiteurs uniques</span>
          </div>
        </div>
        <div className="adm-substat adm-substat--wide">
          <span className="adm-substat__icon" aria-hidden="true">
            <RefreshCw size={18} />
          </span>
          <div>
            <span className="adm-substat__label">Période analysée</span>
            <strong className="adm-substat__value">
              {data.periodDays} jours
              {firstDate && lastDate ? ` · ${formatDate(`${firstDate}T12:00:00Z`)} → ${formatDate(`${lastDate}T12:00:00Z`)}` : ''}
            </strong>
            <span className="adm-substat__note">
              Dernière actualisation à {formatClock('Africa/Porto-Novo', new Date(data.generatedAt))} (Cotonou)
              {refreshing ? ' · actualisation…' : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="adm-ov-grid">
        <section className="adm-card adm-card--dark adm-ov-chart" aria-labelledby="adm-chart-title">
          <header className="adm-card__head">
            <div>
              <p className="adm-card__eyebrow">Trafic</p>
              <h2 id="adm-chart-title" className="adm-card__title">
                Audience sur {data.periodDays} jours
              </h2>
            </div>
            <div className="adm-chart-legend" aria-hidden="true">
              <span>
                <i className="adm-legend-line adm-legend-line--visitors" />
                Visiteurs
              </span>
              <span>
                <i className="adm-legend-line adm-legend-line--sessions" />
                Sessions
              </span>
              <span>
                <i className="adm-legend-bar" />
                Pages vues
              </span>
            </div>
          </header>
          <TrafficChart series={data.series} />
        </section>

        <section className="adm-card adm-ov-live" aria-labelledby="adm-live-title">
          <header className="adm-card__head">
            <div>
              <p className="adm-card__eyebrow adm-card__eyebrow--live">
                <i className={`adm-live-dot ${data.live.count > 0 ? 'is-beating' : ''}`} aria-hidden="true" />
                Temps réel
              </p>
              <h2 id="adm-live-title" className="adm-card__title">
                En direct
              </h2>
            </div>
            <span className="adm-live-count" aria-label={`${data.live.count} visiteur${data.live.count > 1 ? 's' : ''} en direct`}>
              {data.live.count}
            </span>
          </header>
          <p className="adm-live-summary">
            {data.live.count > 0
              ? `${data.live.count} visiteur${data.live.count > 1 ? 's' : ''} actif${data.live.count > 1 ? 's' : ''} sur le site ces 2 dernières minutes.`
              : 'Personne sur le site ces 2 dernières minutes.'}
          </p>
          {data.live.visitors.length === 0 ? (
            <div className="adm-live-empty">
              <span className="adm-live-empty__icon" aria-hidden="true">
                <Radio size={22} />
              </span>
              <p>
                <strong>Calme plat pour l’instant.</strong>
                <br />
                Dès qu’un visiteur ouvre une page, il apparaît ici en quelques secondes.
              </p>
            </div>
          ) : (
            <ul className="adm-live-list">
              {data.live.visitors.map((visitor) => (
                <li key={`${visitor.visitorId}-${visitor.sessionId}`}>
                  <Link to={`/admin/visitors?open=${visitor.visitorId}`} className="adm-live-item">
                    <Avatar
                      label={visitor.identified ? visitor.label : `Visiteur ${shortId(visitor.visitorId)}`}
                      seed={visitor.visitorId}
                      size="sm"
                    />
                    <span className="adm-live-item__body">
                      <span className="adm-live-item__top">
                        <strong>{visitor.identified ? visitor.label : `Visiteur #${shortId(visitor.visitorId)}`}</strong>
                        <span className="adm-live-item__time">{relativeTime(visitor.lastSeen, now.getTime())}</span>
                      </span>
                      <span className="adm-live-item__meta">
                        <span className="adm-live-item__path">{visitor.path}</span>
                        <span>
                          {[visitor.city, visitor.country].filter(Boolean).join(', ') || 'Localisation inconnue'}
                          {visitor.device ? ` · ${visitor.device}` : ''}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="adm-live-foot">Le signal « en direct » correspond à une activité mesurée dans les 2 dernières minutes.</p>
        </section>
      </div>

      <div className="adm-ov-breakdowns">
        <BreakdownCard
          eyebrow="Acquisition"
          title="Sources de trafic"
          items={data.sources}
          emptyText="Aucune source enregistrée sur la période."
        />
        <BreakdownCard
          eyebrow="Contenu"
          title="Pages les plus vues"
          items={data.pages}
          mono
          emptyText="Aucune page vue sur la période."
        />
        <BreakdownCard
          eyebrow="Matériel"
          title="Appareils"
          items={data.devices}
          emptyText="Aucun appareil enregistré sur la période."
        />
        <BreakdownCard
          eyebrow="Géographie"
          title="Localisations estimées"
          items={data.locations}
          emptyText="Localisation indisponible pour les visites de la période."
        />
      </div>

      <div className="adm-ov-lists">
        <section className="adm-card adm-ov-recent" aria-labelledby="adm-recent-visitors-title">
          <header className="adm-card__head">
            <div>
              <p className="adm-card__eyebrow">Audience</p>
              <h2 id="adm-recent-visitors-title" className="adm-card__title adm-card__title--sm">
                Derniers visiteurs
              </h2>
            </div>
            <Link to="/admin/visitors" className="adm-link">
              Tous les visiteurs
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </header>
          {data.recentVisitors.length === 0 ? (
            <EmptyState
              icon={<Users size={22} aria-hidden="true" />}
              title="Aucun visiteur enregistré"
              text="Les premières visites du portfolio apparaîtront ici automatiquement."
            />
          ) : (
            <ul className="adm-recent-list">
              {data.recentVisitors.map((visitor) => {
                const label = visitor.email ? visitor.name || visitor.email : `Visiteur #${shortId(visitor.id)}`;
                return (
                  <li key={visitor.id}>
                    <Link to={`/admin/visitors?open=${visitor.id}`} className="adm-recent-item">
                      <Avatar label={label} seed={visitor.email || visitor.id} size="sm" />
                      <span className="adm-recent-item__main">
                        <strong>
                          {label}
                          {visitor.isLive ? <i className="adm-live-dot is-beating" title="En direct" aria-label="En direct" /> : null}
                        </strong>
                        <small>{visitor.email || [visitor.city, visitor.country].filter(Boolean).join(', ') || 'Identité inconnue'}</small>
                      </span>
                      <span className="adm-recent-item__meta">
                        <span>{visitor.source || 'Direct'}</span>
                        <small>{relativeTime(visitor.lastSeen, now.getTime())}</small>
                      </span>
                      <span className={`adm-badge ${visitor.email ? 'adm-badge--identified' : 'adm-badge--anonymous'}`}>
                        {visitor.email ? 'Identifié' : 'Anonyme'}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="adm-card adm-ov-recent" aria-labelledby="adm-recent-messages-title">
          <header className="adm-card__head">
            <div>
              <p className="adm-card__eyebrow">Boîte de réception</p>
              <h2 id="adm-recent-messages-title" className="adm-card__title adm-card__title--sm">
                Derniers messages
                {data.unreadMessages > 0 ? (
                  <span className="adm-count-pill">
                    {data.unreadMessages} non lu{data.unreadMessages > 1 ? 's' : ''}
                  </span>
                ) : null}
              </h2>
            </div>
            <Link to="/admin/messages" className="adm-link">
              Ouvrir la boîte
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </header>
          {data.recentMessages.length === 0 ? (
            <EmptyState
              icon={<Inbox size={22} aria-hidden="true" />}
              title="Aucun message pour l’instant"
              text="Les messages envoyés depuis le formulaire de contact du portfolio apparaîtront ici."
            />
          ) : (
            <ul className="adm-recent-list">
              {data.recentMessages.map((message) => (
                <li key={message.id}>
                  <Link to={`/admin/messages?open=${message.id}`} className="adm-recent-item">
                    <Avatar label={message.name} seed={message.email} size="sm" />
                    <span className="adm-recent-item__main">
                      <strong>{message.subject || '(Sans sujet)'}</strong>
                      <small>
                        {message.name}
                        {message.company ? ` · ${message.company}` : ''}
                      </small>
                    </span>
                    <span className="adm-recent-item__meta">
                      <small>{relativeTime(message.createdAt, now.getTime())}</small>
                    </span>
                    <MessageStatusBadge status={message.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function TrafficChart({ series }: { series: SeriesPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const width = 760;
  const height = 292;
  const pad = { top: 22, right: 18, bottom: 36, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const count = series.length;
  const maxValue = Math.max(1, ...series.flatMap((point) => [point.visitors, point.sessions, point.pageviews]));
  const top = Math.max(4, Math.ceil(maxValue / 4) * 4);
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top];

  const xFor = (index: number) => (count <= 1 ? pad.left + innerW / 2 : pad.left + (index / (count - 1)) * innerW);
  const yFor = (value: number) => pad.top + innerH - (value / top) * innerH;

  const pathFor = (key: SeriesKey) =>
    series.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index).toFixed(2)} ${yFor(point[key]).toFixed(2)}`).join(' ');

  const areaFor = (key: SeriesKey) => {
    if (count === 0) return '';
    return `${pathFor(key)} L ${xFor(count - 1).toFixed(2)} ${yFor(0).toFixed(2)} L ${xFor(0).toFixed(2)} ${yFor(0).toFixed(2)} Z`;
  };

  const barWidth = Math.max(3, Math.min(20, (innerW / Math.max(1, count)) * 0.42));
  const labelSteps = Math.min(6, count);
  const labelIndexes = new Set<number>();
  for (let step = 0; step < labelSteps; step += 1) {
    labelIndexes.add(labelSteps <= 1 ? 0 : Math.round((step * (count - 1)) / (labelSteps - 1)));
  }

  const handleMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (count === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relativeX = ((event.clientX - rect.left) / rect.width) * width;
    const ratio = Math.min(1, Math.max(0, (relativeX - pad.left) / innerW));
    setHover(Math.round(ratio * (count - 1)));
  };

  const hovered = hover !== null && hover >= 0 && hover < count ? series[hover] : null;
  const summary =
    count > 0
      ? `Graphique du trafic sur ${count} jours. Visiteurs : ${series.reduce((sum, point) => sum + point.visitors, 0)}. Sessions : ${series.reduce((sum, point) => sum + point.sessions, 0)}. Pages vues : ${series.reduce((sum, point) => sum + point.pageviews, 0)}.`
      : 'Aucune donnée de trafic.';

  if (count === 0) {
    return <p className="adm-chart-empty">Aucune donnée de trafic sur cette période.</p>;
  }

  const tooltipLeft = hovered && hover !== null ? Math.min(86, Math.max(14, (xFor(hover) / width) * 100)) : 50;

  return (
    <div className="adm-chart">
      <svg
        className="adm-chart__svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={summary}
        onPointerMove={handleMove}
        onPointerDown={handleMove}
        onPointerLeave={() => setHover(null)}
        onPointerCancel={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d7ff3e" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#d7ff3e" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={yFor(tick)} y2={yFor(tick)} className="adm-chart__grid" />
            <text x={pad.left - 10} y={yFor(tick) + 4} textAnchor="end" className="adm-chart__axis-text">
              {formatNumber(tick)}
            </text>
          </g>
        ))}

        {series.map((point, index) => {
          const barHeight = Math.max(0, yFor(0) - yFor(point.pageviews));
          return (
            <rect
              key={`bar-${point.date}`}
              x={xFor(index) - barWidth / 2}
              y={yFor(point.pageviews)}
              width={barWidth}
              height={barHeight}
              rx={Math.min(3, barWidth / 2)}
              className={`adm-chart__bar ${hover === index ? 'is-active' : ''}`}
            />
          );
        })}

        <path d={areaFor('visitors')} fill={`url(#${gradientId})`} />
        <path d={pathFor('sessions')} className="adm-chart__line adm-chart__line--sessions" />
        <path d={pathFor('visitors')} className="adm-chart__line adm-chart__line--visitors" />

        {hovered && hover !== null ? (
          <g>
            <line x1={xFor(hover)} x2={xFor(hover)} y1={pad.top} y2={yFor(0)} className="adm-chart__guide" />
            <circle cx={xFor(hover)} cy={yFor(hovered.sessions)} r={4} className="adm-chart__dot adm-chart__dot--sessions" />
            <circle cx={xFor(hover)} cy={yFor(hovered.visitors)} r={4.5} className="adm-chart__dot adm-chart__dot--visitors" />
          </g>
        ) : null}

        {series.map((point, index) =>
          labelIndexes.has(index) ? (
            <text
              key={`label-${point.date}`}
              x={xFor(index)}
              y={height - 10}
              textAnchor={index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'}
              className="adm-chart__axis-text"
            >
              {point.label}
            </text>
          ) : null
        )}
      </svg>

      {hovered && hover !== null ? (
        <div className="adm-chart__tooltip" style={{ left: `${tooltipLeft}%` }} role="presentation">
          <strong>
            {hovered.label} · {formatDate(`${hovered.date}T12:00:00Z`)}
          </strong>
          <span>
            <i className="adm-legend-line adm-legend-line--visitors" />
            Visiteurs <b>{formatNumber(hovered.visitors)}</b>
          </span>
          <span>
            <i className="adm-legend-line adm-legend-line--sessions" />
            Sessions <b>{formatNumber(hovered.sessions)}</b>
          </span>
          <span>
            <i className="adm-legend-bar" />
            Pages vues <b>{formatNumber(hovered.pageviews)}</b>
          </span>
        </div>
      ) : null}
    </div>
  );
}

function BreakdownCard({
  eyebrow,
  title,
  items,
  emptyText,
  mono = false,
}: {
  eyebrow: string;
  title: string;
  items: BreakdownItem[];
  emptyText: string;
  mono?: boolean;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="adm-card adm-breakdown">
      <header className="adm-breakdown__head">
        <p className="adm-card__eyebrow">{eyebrow}</p>
        <h2 className="adm-card__title adm-card__title--sm">{title}</h2>
      </header>
      {items.length === 0 ? (
        <p className="adm-muted-note">{emptyText}</p>
      ) : (
        <ul className="adm-breakdown__list">
          {items.map((item, index) => (
            <li key={`${item.label}-${index}`}>
              <div className="adm-breakdown__row">
                <span className={`adm-breakdown__label ${mono ? 'is-mono' : ''}`} title={item.label}>
                  {item.label}
                </span>
                <strong>{formatNumber(item.count)}</strong>
              </div>
              <div className="adm-breakdown__track" aria-hidden="true">
                <span style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}