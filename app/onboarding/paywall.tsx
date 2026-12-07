import { router } from 'expo-router';

import { PaywallView } from '@/components/PaywallView';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';
import { useEntitlement } from '@/lib/useEntitlement';

export default function PaywallScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { setPro } = useEntitlement();

  const finishTrial = () => {
    setPro(true);
    router.replace('/(tabs)/today');
  };

  const finishFree = (trackedTool: ToolId) => {
    setPro(false);
    setPrefs({ trackedTool });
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
