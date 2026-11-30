import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SelectableRow } from '@/components/SelectableRow';
import { TOOL_CATALOG } from '@/constants/tools';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { usePrefs } from '@/context/PrefsProvider';
import type { ToolId } from '@/data/types';

export default function ToolsScreen() {
  const { prefs, setPrefs } = usePrefs();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ToolId[]>(prefs.tools);

  useEffect(() => {
    setSelected(prefs.tools);
  }, [prefs.tools]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_CATALOG;
    return TOOL_CATALOG.filter((tool) => {
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.subtitle.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const toggle = (id: ToolId) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((tool) => tool !== id) : [...current, id]
    );
  };

  return (
    <Screen
      title="Which tools do you use?"
      subtitle="Pick the ones you care about. You can change this anytime."
      edges={['left', 'right']}
      footer={
        <Button
          label="Continue"
          disabled={selected.length === 0}
          onPress={() => {
            setPrefs({ tools: selected });
            router.push('/onboarding/catch-up');
          }}
        />
      }
    >
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search tools"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        style={styles.search}
      />
      <View style={styles.list}>
        {filtered.map((tool) => (
          <SelectableRow
            key={tool.id}
            title={tool.name}
            detail={tool.subtitle}
            selected={selected.includes(tool.id)}
            onPress={() => toggle(tool.id)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    ...typography.body,
    color: colors.foreground,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
});
