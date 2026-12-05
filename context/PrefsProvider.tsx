import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  DEFAULT_PREFS,
  mergePrefs,
  PREFS_STORAGE_KEY,
  type Prefs,
} from '@/lib/prefs';

type PrefsContextValue = {
  prefs: Prefs;
  setPrefs: (patch: Partial<Prefs>) => void;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(PREFS_STORAGE_KEY).then((raw) => {
      if (cancelled || !raw) return;
      try {
        const parsed = JSON.parse(raw) as Partial<Prefs>;
        const next = mergePrefs(DEFAULT_PREFS, parsed);
        if (
          !next.isPro &&
          (next.trackedTool == null || !next.tools.includes(next.trackedTool))
        ) {
          next.trackedTool = next.tools[0] ?? null;
        }
        setPrefsState(next);
      } catch {
        // Keep defaults if storage is corrupt.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((current) => {
      const next = mergePrefs(current, patch);
      void AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, setPrefs }), [prefs, setPrefs]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) {
    throw new Error('usePrefs must be used inside PrefsProvider');
  }
  return ctx;
}
