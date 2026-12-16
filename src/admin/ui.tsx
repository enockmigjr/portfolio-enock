import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2, X } from 'lucide-react';
import type { MessageStatus } from '../../shared/types';
import { Dialog } from '../components/Dialog';

/* ----------------------------- Toasts ----------------------------- */

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      counter.current += 1;
      const id = counter.current;
      setItems((previous) => [...previous.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 4800);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="adm-toasts" role="status" aria-live="polite">
        {items.map((item) => {
          const Icon = item.tone === 'success' ? CheckCircle2 : item.tone === 'error' ? AlertCircle : Info;
          return (
            <div key={item.id} className={`adm-toast adm-toast--${item.tone}`}>
              <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>{item.message}</span>
              <button type="button" className="adm-toast__close" onClick={() => dismiss(item.id)} aria-label="Fermer la notification">
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast doit être utilisé dans ToastProvider.');
  return context;
}

/* ----------------------------- Page header ----------------------------- */

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow = 'Administration', title, description, actions }: PageHeaderProps) {
  return (
    <header className="adm-page-head">
      <div className="adm-page-head__copy">
        <p className="adm-eyebrow">{eyebrow}</p>
        <h1 className="adm-page-head__title">{title}</h1>
        {description ? <p className="adm-page-head__desc">{description}</p> : null}
      </div>
      {actions ? <div className="adm-page-head__actions">{actions}</div> : null}
    </header>
  );
}

/* ----------------------------- Buttons ----------------------------- */

interface ActionButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md';
  type?: 'button' | 'submit';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  className?: string;
  title?: string;
  ariaLabel?: string;
}

export function ActionButton({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  icon,
  className = '',
  title,
  ariaLabel,
}: ActionButtonProps) {
  return (
    <button
      type={type}
      className={`adm-btn adm-btn--${variant} adm-btn--${size} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      aria-label={ariaLabel}
    >
      {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}

/* ----------------------------- Form field ----------------------------- */

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: boolean;
  required?: boolean;
  count?: { value: number; max: number };
  className?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, required, count, className = '', children }: FieldProps) {
  return (
    <div className={`adm-field ${error ? 'has-error' : ''} ${className}`.trim()}>
      <div className="adm-field__label-row">
        <label htmlFor={htmlFor}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        {count ? (
          <span className={`adm-field__count ${count.value > count.max ? 'is-over' : ''}`}>
            {count.value}/{count.max}
          </span>
        ) : null}
      </div>
      {children}
      {hint && !error ? <p className="adm-field__hint">{hint}</p> : null}
    </div>
  );
}

/* ----------------------------- Confirm dialog ----------------------------- */

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  eyebrow = 'Confirmation',
  children,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!loading) onClose();
      }}
      title={title}
      eyebrow={eyebrow}
      size="md"
      footer={
        <>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--md" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`adm-btn adm-btn--md ${danger ? 'adm-btn--danger' : 'adm-btn--primary'}`}
            onClick={onConfirm}
            disabled={loading}
            data-autofocus="true"
          >
            {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : null}
            <span>{confirmLabel}</span>
          </button>
        </>
      }
    >
      <div className="adm-confirm">{children}</div>
    </Dialog>
  );
}

/* ----------------------------- Pagination ----------------------------- */

interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
  unit?: string;
}

export function Pagination({ page, total, limit, onChange, unit = 'éléments' }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total <= 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <nav className="adm-pagination" aria-label="Pagination">
      <p>
        <strong>{from}</strong>–<strong>{to}</strong> sur <strong>{total}</strong> {unit}
      </p>
      <div className="adm-pagination__controls">
        <button type="button" className="adm-icon-btn" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Page précédente">
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <span>
          Page {page} / {pages}
        </span>
        <button type="button" className="adm-icon-btn" onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Page suivante">
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

/* ----------------------------- Empty state ----------------------------- */

export function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="adm-empty">
      <span className="adm-empty__icon" aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

/* ----------------------------- Badges & avatar ----------------------------- */

const MESSAGE_STATUS_LABELS: Record<MessageStatus, string> = {
  new: 'Nouveau',
  read: 'Lu',
  replied: 'Répondu',
  archived: 'Archivé',
};

export function MessageStatusBadge({ status }: { status: MessageStatus }) {
  return <span className={`adm-badge adm-badge--msg-${status}`}>{MESSAGE_STATUS_LABELS[status]}</span>;
}

export function messageStatusLabel(status: MessageStatus): string {
  return MESSAGE_STATUS_LABELS[status];
}

export function initialsOf(value: string): string {
  const cleaned = value.trim();
  if (!cleaned) return '?';
  const visitorMatch = /^Visiteur #(.+)$/.exec(cleaned);
  if (visitorMatch) return visitorMatch[1].slice(0, 2).toUpperCase();
  const parts = cleaned.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

const AVATAR_TONES = ['cobalt', 'flame', 'acid', 'ink', 'plum'];

export function toneFor(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function Avatar({ label, seed, size = 'md' }: { label: string; seed?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`adm-avatar adm-avatar--${size} adm-avatar--${toneFor(seed ?? label)}`} aria-hidden="true">
      {initialsOf(label)}
    </span>
  );
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

/* ----------------------------- Misc hooks ----------------------------- */

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useInterval(callback: () => void, delayMs: number | null): void {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delayMs === null) return;
    const timer = window.setInterval(() => saved.current(), delayMs);
    return () => window.clearInterval(timer);
  }, [delayMs]);
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="adm-loading" role="status">
      <Loader2 size={22} className="spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="adm-error-panel" role="alert">
      <AlertCircle size={20} aria-hidden="true" />
      <div>
        <p>{message}</p>
        {onRetry ? (
          <button type="button" className="adm-link-btn" onClick={onRetry}>
            Réessayer
          </button>
        ) : null}
      </div>
    </div>
  );
}