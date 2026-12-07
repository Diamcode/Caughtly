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
  ENTITLEMENT_KEY,
  legacyIsProFromPrefs,
  readEntitlement,
} from '@/lib/entitlement';
import { PREFS_STORAGE_KEY } from '@/lib/prefs';

type EntitlementContextValue = {
  isPro: boolean;
  setPro: (next: boolean) => void;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

let loading: Promise<boolean> | null = null;

/** Read the entitlement, copying prefs.isPro the first time the new key is missing. */
export function loadEntitlement(): Promise<boolean> {
  if (!loading) {
    loading = (async () => {
      const [entRaw, prefsRaw] = await Promise.all([
        AsyncStorage.getItem(ENTITLEMENT_KEY),
        AsyncStorage.getItem(PREFS_STORAGE_KEY),
      ]);
      const stored = parseJson(entRaw);
      const legacy = legacyIsProFromPrefs(parseJson(prefsRaw));
      const result = readEntitlement(stored, legacy);
      if (result.migrated) {
        await AsyncStorage.setItem(ENTITLEMENT_KEY, JSON.stringify(result.value));
      }
      return result.value.isPro;
    })();
  }
  return loading;
}

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadEntitlement().then((value) => {
      if (!cancelled) setIsPro(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setPro = useCallback((next: boolean) => {
    setIsPro(next);
    loading = Promise.resolve(next);
    void AsyncStorage.setItem(ENTITLEMENT_KEY, JSON.stringify({ isPro: next }));
  }, []);

  const value = useMemo(() => ({ isPro, setPro }), [isPro, setPro]);

  return (
    <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>
  );
}

export function useEntitlement(): EntitlementContextValue {
  const ctx = useContext(EntitlementContext);
  if (!ctx) {
    throw new Error('useEntitlement must be used inside EntitlementProvider');
  }
  return ctx;
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
