import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { ToolId } from '@/data/types';

type BriefingUiContextValue = {
  isExpanded: (iso: string, toolId: ToolId) => boolean;
  toggleExpanded: (iso: string, toolId: ToolId) => void;
  expandedSet: (iso: string) => ReadonlySet<ToolId>;
};

const BriefingUiContext = createContext<BriefingUiContextValue | null>(null);

function keyFor(iso: string, toolId: ToolId): string {
  return `${iso}:${toolId}`;
}

/** In-memory Show all state, shared by Today, Calendar, and Next. */
export function BriefingUiProvider({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  const isExpanded = useCallback(
    (iso: string, toolId: ToolId) => expanded.has(keyFor(iso, toolId)),
    [expanded]
  );

  const toggleExpanded = useCallback((iso: string, toolId: ToolId) => {
    const key = keyFor(iso, toolId);
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const expandedSet = useCallback(
    (iso: string) => {
      const prefix = `${iso}:`;
      const tools = new Set<ToolId>();
      for (const key of expanded) {
        if (key.startsWith(prefix)) {
          tools.add(key.slice(prefix.length) as ToolId);
        }
      }
      return tools;
    },
    [expanded]
  );

  const value = useMemo(
    () => ({ isExpanded, toggleExpanded, expandedSet }),
    [isExpanded, toggleExpanded, expandedSet]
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
