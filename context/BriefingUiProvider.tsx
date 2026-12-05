import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

type BriefingUiContextValue = {
  isExpanded: (iso: string) => boolean;
  toggleExpanded: (iso: string) => void;
};

const BriefingUiContext = createContext<BriefingUiContextValue | null>(null);

/** In-memory collapsed-list state, shared by Today, Calendar, and Next. */
export function BriefingUiProvider({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  const isExpanded = useCallback(
    (iso: string) => expanded.has(iso),
    [expanded]
  );

  const toggleExpanded = useCallback((iso: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(iso)) next.delete(iso);
      else next.add(iso);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ isExpanded, toggleExpanded }),
    [isExpanded, toggleExpanded]
  );

  return (
    <BriefingUiContext.Provider value={value}>
      {children}
    </BriefingUiContext.Provider>
  );
}

export function useBriefingUi() {
  const ctx = useContext(BriefingUiContext);
  if (!ctx) {
    throw new Error('useBriefingUi must be used inside BriefingUiProvider');
  }
  return ctx;
}
