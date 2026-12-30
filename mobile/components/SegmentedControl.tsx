import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../lib/theme';

interface Props<T extends string> {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export default function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.container}>
      {options.map(({ key, label }) => {
        const active = key === value;
        return (
          <TouchableOpacity
            key={key}
            style={[styles.button, active && styles.active]}
            onPress={() => onChange(key)}
            accessibilityRole="button"
            aria-pressed={active}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', gap: 3, padding: 3, marginHorizontal: 16, marginTop: 12, marginBottom: 4,
    backgroundColor: colors.surface2, borderRadius: 11,
  },
  button: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 8 },
  active: {
    backgroundColor: colors.surface,
    shadowColor: colors.ink, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2,
  },
  label: { fontSize: 13.5, fontWeight: '600', color: colors.inkSoft },
  activeLabel: { color: colors.ink },
});
