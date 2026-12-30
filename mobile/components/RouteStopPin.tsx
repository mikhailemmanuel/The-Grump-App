import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { colors, serif } from '../lib/theme';

interface Props {
  number: number;
  /** An open stop: its position is only a guess. */
  open: boolean;
}

/** Numbered dot for one stop of a planned day. */
export default function RouteStopPin({ number, open }: Props) {
  return (
    <View style={[styles.dot, open && styles.open]}>
      <Text style={[styles.number, open && styles.openNumber]}>{number}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.pine, borderWidth: 2, borderColor: colors.surface,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.32, shadowRadius: 6, elevation: 6,
  },
  open: { backgroundColor: colors.surface, borderColor: colors.brass, borderStyle: 'dashed' },
  number: { color: '#FFFFFF', fontFamily: serif, fontSize: 13, fontWeight: '700' },
  openNumber: { color: '#8A5F1C' },
});
