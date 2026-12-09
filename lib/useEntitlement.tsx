import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';

type EntitlementContextValue = {
  isPro: true;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

/** Always Pro. Storage and legacy prefs are unused. */
export function loadEntitlement(): Promise<boolean> {
  return Promise.resolve(true);
}

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const value = useMemo((): EntitlementContextValue => ({ isPro: true }), []);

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
