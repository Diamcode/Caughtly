import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { fetchUpdates } from '@/data/updates';
import type { Impact, ToolId, Update } from '@/data/types';

/**
 * Catalog cache. Independent of role and tracked tools — a prefs change
 * re-filters in memory and must not clear this store.
 */
const STORAGE_KEY = 'caughtly.updates.v1';

type Status = 'loading' | 'ready' | 'error';

type CachePayload = {
  updates: Update[];
  fetchedAt: number;
};

type UpdatesContextValue = {
  updates: Update[];
  status: Status;
  error: string | null;
  refreshing: boolean;
  retry: () => void;
  refresh: () => void;
};

const UpdatesContext = createContext<UpdatesContextValue | null>(null);

export function UpdatesProvider({ children }: { children: ReactNode }) {
  const [updates, setUpdates] = useState<Update[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const memoryRef = useRef<CachePayload | null>(null);
  const generation = useRef(0);
  const inflight = useRef<Promise<void> | null>(null);

  const load = useCallback(() => {
    if (inflight.current) return inflight.current;

    const run = (async () => {
      const gen = ++generation.current;

      if (!memoryRef.current) {
        const stored = await readStored();
        if (gen !== generation.current) return;
        if (stored) {
          memoryRef.current = stored;
          setUpdates(stored.updates);
          setStatus('ready');
          setError(null);
        }
      }

      if (memoryRef.current) {
        setRefreshing(true);
      } else {
        setStatus('loading');
        setError(null);
      }

      try {
        const next = await fetchUpdates();
        if (gen !== generation.current) return;
        const payload: CachePayload = { updates: next, fetchedAt: Date.now() };
        memoryRef.current = payload;
        setUpdates(next);
        setStatus('ready');
        setError(null);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (err) {
        if (gen !== generation.current) return;
        if (memoryRef.current) {
          setUpdates(memoryRef.current.updates);
          setStatus('ready');
          setError(null);
          return;
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Could not load updates.');
      } finally {
        if (gen === generation.current) setRefreshing(false);
      }
    })();

    inflight.current = run;
    void run.finally(() => {
      if (inflight.current === run) inflight.current = null;
    });
    return run;
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const appState = { current: AppState.currentState };
    const subscription = AppState.addEventListener('change', (next) => {
      const previous = appState.current;
      appState.current = next;
      if (
        previous != null &&
        /inactive|background/.test(previous) &&
        next === 'active'
      ) {
        void load();
      }
    });
    return () => subscription.remove();
  }, [load]);

  const refresh = useCallback(() => {
    void load();
  }, [load]);

  const value = useMemo(
    () => ({ updates, status, error, refreshing, retry: refresh, refresh }),
    [updates, status, error, refreshing, refresh]
  );

  return (
    <UpdatesContext.Provider value={value}>{children}</UpdatesContext.Provider>
  );
}

export function useUpdates() {
  const ctx = useContext(UpdatesContext);
  if (!ctx) {
    throw new Error('useUpdates must be used inside UpdatesProvider');
  }
  return ctx;
}

async function readStored(): Promise<CachePayload | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachePayload>;
    if (!Array.isArray(parsed.updates) || typeof parsed.fetchedAt !== 'number') {
      return null;
    }
    const updates = parsed.updates.filter(isStoredUpdate);
    if (updates.length === 0 && parsed.updates.length > 0) return null;
    return { updates, fetchedAt: parsed.fetchedAt };
  } catch {
    return null;
  }
}

function isStoredUpdate(value: unknown): value is Update {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Update>;
  return (
    typeof row.id === 'string' &&
    typeof row.toolId === 'string' &&
    isToolIdValue(row.toolId) &&
    typeof row.toolName === 'string' &&
    typeof row.title === 'string' &&
    typeof row.summary === 'string' &&
    typeof row.body === 'string' &&
    typeof row.publishedAt === 'string' &&
    typeof row.publishedHour === 'number' &&
    isImpactValue(row.impact) &&
    isRecord(row.forYou) &&
    Array.isArray(row.changes) &&
    Array.isArray(row.roles) &&
    Array.isArray(row.tags) &&
    isRecord(row.relevance) &&
    typeof row.sourceUrl === 'string' &&
    (row.importance == null || typeof row.importance === 'number')
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isImpactValue(value: unknown): value is Impact {
  return value === 'Big' || value === 'Useful' || value === 'Minor';
}

function isToolIdValue(value: string): value is ToolId {
  return (
    value === 'chatgpt' ||
    value === 'claude' ||
    value === 'figma' ||
    value === 'cursor' ||
    value === 'midjourney' ||
    value === 'notion' ||
    value === 'linear' ||
    value === 'github-copilot' ||
    value === 'grokbot'
  );
}
