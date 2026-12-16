import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ContentPayload } from '../../shared/types';
import { fetchContent } from './api';

type ContentStatus = 'loading' | 'ready' | 'error';

interface ContentContextValue {
  status: ContentStatus;
  content: ContentPayload | null;
  error: string | null;
  reload: () => void;
}

const ContentContext = createContext<ContentContextValue | null>(null);

export function ContentProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ContentStatus>('loading');
  const [content, setContent] = useState<ContentPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    fetchContent(controller.signal)
      .then((data) => {
        setContent(data);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Impossible de charger le contenu du portfolio.');
        setStatus('error');
      });
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const value = useMemo<ContentContextValue>(() => ({ status, content, error, reload }), [status, content, error, reload]);

  return createElement(ContentContext.Provider, { value }, children);
}

export function useContent(): ContentContextValue {
  const context = useContext(ContentContext);
  if (!context) throw new Error('useContent doit être utilisé dans ContentProvider.');
  return context;
}

export function useRequiredContent(): ContentPayload {
  const { content } = useContent();
  if (!content) throw new Error('Contenu indisponible.');
  return content;
}