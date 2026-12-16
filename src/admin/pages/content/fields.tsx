import { useId, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { Field } from '../../ui';

interface BaseProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  required,
  placeholder,
  className = '',
  type = 'text',
  maxLength = 200,
  mono = false,
}: BaseProps & { type?: 'text' | 'email' | 'tel' | 'url' | 'number'; maxLength?: number; mono?: boolean }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} required={required} className={className}>
      <input
        id={id}
        className={`adm-input ${mono ? 'is-mono' : ''}`}
        type={type}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  hint,
  required,
  placeholder,
  className = '',
  rows = 4,
  maxLength = 1200,
  count = true,
}: BaseProps & { rows?: number; maxLength?: number; count?: boolean }) {
  const id = useId();
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      required={required}
      className={className}
      count={count ? { value: value.length, max: maxLength } : undefined}
    >
      <textarea
        id={id}
        className="adm-textarea"
        rows={rows}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  required,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  hint?: string;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} required={required} className={className}>
      <select id={id} className="adm-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ToggleField({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="adm-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="adm-toggle__track" aria-hidden="true">
        <i />
      </span>
      <span className="adm-toggle__text">
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </span>
    </label>
  );
}

export function ListField({
  label,
  values,
  onChange,
  hint,
  placeholder,
  addLabel = 'Ajouter une ligne',
  maxItems = 15,
  maxLength = 400,
  required,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  hint?: string;
  placeholder?: string;
  addLabel?: string;
  maxItems?: number;
  maxLength?: number;
  required?: boolean;
}) {
  const update = (index: number, next: string) => onChange(values.map((item, i) => (i === index ? next : item)));
  const remove = (index: number) => onChange(values.filter((_, i) => i !== index));
  return (
    <div className="adm-field">
      <div className="adm-field__label-row">
        <span className="adm-field__legend">
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </span>
        <span className="adm-field__count">
          {values.length}/{maxItems}
        </span>
      </div>
      {hint ? <p className="adm-field__hint adm-field__hint--top">{hint}</p> : null}
      <div className="adm-list-editor">
        {values.length === 0 ? <p className="adm-list-editor__empty">Aucune entrée pour l’instant.</p> : null}
        {values.map((value, index) => (
          <div key={index} className="adm-list-editor__row">
            <span className="adm-list-editor__index" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <input
              className="adm-input"
              type="text"
              value={value}
              placeholder={placeholder}
              maxLength={maxLength}
              aria-label={`${label} — entrée ${index + 1}`}
              onChange={(event) => update(index, event.target.value)}
            />
            <button
              type="button"
              className="adm-icon-btn adm-icon-btn--sm adm-list-editor__remove"
              onClick={() => remove(index)}
              aria-label={`Supprimer l’entrée ${index + 1}`}
              title="Supprimer cette ligne"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      {values.length < maxItems ? (
        <button type="button" className="adm-add-line" onClick={() => onChange([...values, ''])}>
          <Plus size={15} aria-hidden="true" />
          {addLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ReorderButtons({
  index,
  total,
  disabled,
  onMove,
  label,
}: {
  index: number;
  total: number;
  disabled?: boolean;
  onMove: (from: number, to: number) => void;
  label: string;
}) {
  return (
    <span className="adm-reorder" role="group" aria-label={`Réordonner ${label}`}>
      <button
        type="button"
        className="adm-icon-btn adm-icon-btn--sm"
        onClick={() => onMove(index, index - 1)}
        disabled={disabled || index === 0}
        aria-label={`Monter ${label}`}
        title="Monter"
      >
        <ChevronUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="adm-icon-btn adm-icon-btn--sm"
        onClick={() => onMove(index, index + 1)}
        disabled={disabled || index === total - 1}
        aria-label={`Descendre ${label}`}
        title="Descendre"
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    </span>
  );
}

export function FormSection({ title, eyebrow, children, columns = 1 }: { title: string; eyebrow?: string; children: ReactNode; columns?: 1 | 2 }) {
  return (
    <section className="adm-card adm-set-card">
      <header className="adm-edit-section__head">
        <div>
          {eyebrow ? <p className="adm-card__eyebrow">{eyebrow}</p> : null}
          <h2 className="adm-card__title adm-card__title--sm">{title}</h2>
        </div>
      </header>
      <div className={`adm-form ${columns === 2 ? 'adm-form--grid' : ''}`}>{children}</div>
    </section>
  );
}