import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../lib/theme';

interface Props<T extends string | number> {
  label: string;
  options: readonly { key: T; label: string }[];
  isOn: (key: T) => boolean;
  onPress: (key: T) => void;
}

/** One labelled, sideways-scrolling row of filter chips. */
export default function FilterRow<T extends string | number>({ label, options, isOn, onPress }: Props<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.label}>{label}</Text>
      {options.map((o) => {
        const on = isOn(o.key);
        return (
          <TouchableOpacity
            key={o.key}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onPress(o.key)}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${o.label}`}
            aria-pressed={on}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingVertical: 5 },
  label: {
    fontSize: 10, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase',
    color: colors.inkFaint, marginRight: 2,
  },
  chip: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
    borderRadius: 999, paddingVertical: 5, paddingHorizontal: 11,
  },
  chipOn: { backgroundColor: colors.pine, borderColor: colors.pine },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.inkSoft },
  chipTextOn: { color: '#FFFFFF' },
});
