import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { TOOL_CATALOG } from '@/constants/tools';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';
import { spacing } from '@/constants/theme';
import { confirmBriefingChange } from '@/lib/confirmBriefingChange';
import {
  activeTools,
  briefingPrefsChanged,
  isToolLocked,
  mergePrefs,
  type Prefs,
} from '@/lib/prefs';

export default function EditToolsScreen() {
  const { prefs, setPrefs } = usePrefs();
  const tracked = activeTools(prefs);

  const openPaywall = (pendingTool?: ToolId) => {
    router.push({
      pathname: '/paywall',
      params: pendingTool ? { pendingTool } : {},
    });
  };

  const saveBriefingPatch = (patch: Partial<Prefs>) => {
    const next = mergePrefs(prefs, patch);
    if (!briefingPrefsChanged(prefs, next)) {
      setPrefs(patch);
      return;
    }
    confirmBriefingChange(() => setPrefs(patch));
  };

  const toggle = (id: ToolId) => {
    const locked = isToolLocked(prefs, id);
    if (locked) {
      openPaywall();
      return;
    }

    const isTracked = tracked.includes(id);
    if (isTracked) {
      const tools = prefs.tools.filter((tool) => tool !== id);
      const stillTracked =
        prefs.trackedTool != null && tools.includes(prefs.trackedTool);
      saveBriefingPatch({
        tools,
        trackedTool: stillTracked ? prefs.trackedTool : (tools[0] ?? null),
      });
      return;
    }

    if (prefs.isPro || tracked.length === 0) {
      saveBriefingPatch({
        tools: [...prefs.tools, id],
        trackedTool: prefs.isPro ? prefs.trackedTool : id,
      });
      return;
    }

    openPaywall(id);
  };

  return (
    <Screen
      title="Which tools do you use?"
      subtitle="Pick the ones you care about. You can change this anytime."
      edges={['left', 'right']}
    >
      <View style={styles.list}>
        {TOOL_CATALOG.map((tool) => {
          const locked = isToolLocked(prefs, tool.id);
          const selected = tracked.includes(tool.id);
          return (
            <SelectableRow
              key={tool.id}
              title={tool.name}
              detail={tool.subtitle}
              selected={selected}
              locked={locked}
              onPress={() => toggle(tool.id)}
            />
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
