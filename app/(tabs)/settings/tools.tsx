import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { TOOL_CATALOG } from '@/constants/tools';
import { spacing } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import { useEntitlement } from '@/lib/useEntitlement';
import type { ToolId } from '@/data/types';
import { confirmBriefingChange } from '@/lib/confirmBriefingChange';
import {
  activeTools,
  applyToolTap,
  isToolLocked,
  sameToolDraft,
  toolDraftFromPrefs,
  type ToolDraft,
} from '@/lib/prefs';

export default function EditToolsScreen() {
  const { prefs, setPrefs } = usePrefs();
  const { isPro } = useEntitlement();
  const savedStamp = `${isPro}:${prefs.trackedTool ?? ''}:${prefs.tools.join('\0')}`;
  const [stamp, setStamp] = useState(savedStamp);
  const [draft, setDraft] = useState<ToolDraft>(() => toolDraftFromPrefs(prefs));
  if (stamp !== savedStamp) {
    setStamp(savedStamp);
    setDraft(toolDraftFromPrefs(prefs));
  }
  const shown = stamp === savedStamp ? draft : toolDraftFromPrefs(prefs);
  const view = { ...prefs, tools: shown.tools, trackedTool: shown.trackedTool };
  const tracked = activeTools(view, isPro);
  const unchanged = sameToolDraft(prefs, shown);

  const openPaywall = (pendingTool?: ToolId) => {
    router.push({
      pathname: '/paywall',
      params: pendingTool ? { pendingTool } : {},
    });
  };

  const toggle = (id: ToolId) => {
    const result = applyToolTap(prefs, shown, id, isPro);
    if (result.action === 'paywall') {
      openPaywall(result.pendingTool);
      return;
    }
    setDraft(result.draft);
  };

  const apply = () => {
    if (unchanged) return;
    confirmBriefingChange(() => {
      setPrefs({ tools: shown.tools, trackedTool: shown.trackedTool });
      router.back();
    });
  };

  return (
    <Screen
      title="Which tools do you use?"
      subtitle="Pick the ones you care about. You can change this anytime."
      edges={['left', 'right']}
      footer={<Button label="Apply" disabled={unchanged} onPress={apply} />}
    >
      <View style={styles.list}>
        {TOOL_CATALOG.map((tool) => {
          const locked = isToolLocked(view, tool.id, isPro);
          const selected = tracked.includes(tool.id);
          return (
            <SelectableRow
              key={tool.id}
              title={tool.name}
              detail={tool.subtitle}
              selected={selected}
              locked={locked}
              indicator="checkbox"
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
