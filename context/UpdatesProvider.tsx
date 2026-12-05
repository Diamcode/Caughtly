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

const STORAGE_KEY = 'caughtly.updates.v1';
const TTL_MS = 5 * 60 * 1000;

type Status = 'loading' | 'ready' | 'error';

type CachePayload = {
  updates: Update[];
  fetchedAt: number;
};

type UpdatesContextValue = {
  updates: Update[];
  status: Status;
  error: string | null;
  retry: () => void;
};

const UpdatesContext = createContext<UpdatesContextValue | null>(null);

export function UpdatesProvider({ children }: { children: ReactNode }) {
  const [updates, setUpdates] = useState<Update[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const memoryRef = useRef<CachePayload | null>(null);
  const generation = useRef(0);

  const load = useCallback(async (force: boolean) => {
    const gen = ++generation.current;

    let cached = memoryRef.current;
    if (!cached) {
      const stored = await readStored();
      if (gen !== generation.current) return;
      if (stored) {
        cached = stored;
        memoryRef.current = stored;
        setUpdates(stored.updates);
        setStatus('ready');
        setError(null);
      }
    }

    const fresh = cached != null && Date.now() - cached.fetchedAt < TTL_MS;
    if (!force && fresh) return;

    if (!cached) {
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
    }
  }, []);

  useEffect(() => {
    void load(false);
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
        void load(false);
      }
    });
    return () => subscription.remove();
  }, [load]);

  const retry = useCallback(() => {
    void load(true);
  }, [load]);

  const value = useMemo(
    () => ({ updates, status, error, retry }),
    [updates, status, error, retry]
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
    typeof row.sourceUrl === 'string'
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
