import { router, useLocalSearchParams } from 'expo-router';

import { PaywallView } from '@/components/PaywallView';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';
import { confirmBriefingChange } from '@/lib/confirmBriefingChange';
import {
  briefingPrefsChanged,
  isToolId,
  mergePrefs,
  mergeTools,
  type Prefs,
} from '@/lib/prefs';

export default function SettingsPaywallScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { pendingTool } = useLocalSearchParams<{ pendingTool?: string }>();
  const pending =
    typeof pendingTool === 'string' && isToolId(pendingTool) ? pendingTool : null;
  const selectedTools = mergeTools(prefs.tools, pending);

  const commit = (patch: Partial<Prefs>) => {
    const save = () => {
      setPrefs(patch);
      router.back();
    };
    if (briefingPrefsChanged(prefs, mergePrefs(prefs, patch))) {
      confirmBriefingChange(save);
      return;
    }
    save();
  };

  const finishTrial = () => {
    commit({
      isPro: true,
      tools: selectedTools,
      trackedTool: prefs.trackedTool ?? selectedTools[0] ?? null,
    });
  };

  const finishFree = (trackedTool: ToolId) => {
    commit({
      isPro: false,
      tools: selectedTools,
      trackedTool,
    });
  };

  return (
    <PaywallView
      selectedTools={selectedTools}
      onStartTrial={finishTrial}
      onConfirmFree={finishFree}
    />
  );
}
