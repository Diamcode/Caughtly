import { router, useLocalSearchParams } from 'expo-router';

import { PaywallView } from '@/components/PaywallView';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';
import { isToolId, mergeTools } from '@/lib/prefs';

export default function SettingsPaywallScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { pendingTool } = useLocalSearchParams<{ pendingTool?: string }>();
  const pending =
    typeof pendingTool === 'string' && isToolId(pendingTool) ? pendingTool : null;
  const selectedTools = mergeTools(prefs.tools, pending);

  const finishTrial = () => {
    setPrefs({
      isPro: true,
      tools: selectedTools,
      trackedTool: prefs.trackedTool ?? selectedTools[0] ?? null,
    });
    router.back();
  };

  const finishFree = (trackedTool: ToolId) => {
    setPrefs({
      isPro: false,
      tools: selectedTools,
      trackedTool,
    });
    router.back();
  };

  return (
    <PaywallView
      selectedTools={selectedTools}
      onStartTrial={finishTrial}
      onConfirmFree={finishFree}
    />
  );
}
