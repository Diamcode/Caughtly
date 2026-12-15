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

import { prefsWithoutPro } from '@/lib/entitlement';
import { loadEntitlement } from '@/lib/useEntitlement';
import { syncDailyBriefingNotification } from '@/lib/notifications';
import {
  DEFAULT_PREFS,
  mergePrefs,
  normalizePrefs,
  PREFS_STORAGE_KEY,
  prefsStorageNeedsRewrite,
  type Prefs,
} from '@/lib/prefs';

type PrefsContextValue = {
  prefs: Prefs;
  setPrefs: (patch: Partial<Prefs>) => void;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadEntitlement();
      const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
      if (cancelled) return;
      if (!raw) {
        setHydrated(true);
        return;
      }
      try {
        const parsed: unknown = JSON.parse(raw);
        const next = normalizePrefs(parsed);
        if (next.trackedTool == null || !next.tools.includes(next.trackedTool)) {
          next.trackedTool = next.tools[0] ?? null;
        }
        const stored = { ...prefsWithoutPro(next), isPro: false };
        if (!cancelled) setPrefsState(stored);
        const dropPro = isRecord(parsed) && 'isPro' in parsed;
        if (dropPro || prefsStorageNeedsRewrite(parsed, next)) {
          await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefsWithoutPro(stored)));
        }
      } catch {
        // Keep defaults if storage is corrupt.
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void syncDailyBriefingNotification(prefs.notifications, prefs.catchUpTime);
  }, [hydrated, prefs.notifications, prefs.catchUpTime]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((current) => {
      const next = { ...prefsWithoutPro(mergePrefs(current, patch)), isPro: false };
      void AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefsWithoutPro(next)));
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
