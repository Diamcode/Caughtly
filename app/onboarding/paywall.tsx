import { router } from 'expo-router';

import { PaywallView } from '@/components/PaywallView';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';

export default function PaywallScreen() {
  const { prefs, setPrefs } = usePrefs();

  const finishTrial = () => {
    setPrefs({ isPro: true });
    router.replace('/(tabs)/today');
  };

  const finishFree = (trackedTool: ToolId) => {
    setPrefs({ isPro: false, trackedTool });
    router.replace('/(tabs)/today');
  };

  return (
    <PaywallView
      selectedTools={prefs.tools}
      edges={['left', 'right']}
      onStartTrial={finishTrial}
      onConfirmFree={finishFree}
    />
  );
}
