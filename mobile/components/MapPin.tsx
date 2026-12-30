import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { VenueOut } from '../lib/types';
import { colors } from '../lib/theme';

export const PIN_KINDS = {
  restaurant: { color: colors.pine, icon: 'restaurant' },
  hotel: { color: colors.brass, icon: 'bed' },
} as const;

export function pinKind(venue: VenueOut) {
  return venue.entity_type === 'hotel' ? PIN_KINDS.hotel : PIN_KINDS.restaurant;
}

/** Score inside the pin, with a fork or bed badge so the type doesn't rely on color. */
export default function MapPin({ venue }: { venue: VenueOut }) {
  const { color, icon } = pinKind(venue);
  return (
    <View style={styles.pin}>
      <View style={[styles.head, { backgroundColor: color }]}>
        <Text style={styles.score}>{Math.round(venue.composite_score ?? 0)}</Text>
      </View>
      <View style={styles.badge}>
        <Ionicons name={icon} size={11} color={color} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The rotated square's corner is the tip, and it lands on the bottom edge of this box.
  pin: { width: 44, height: 44, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 },
  head: {
    width: 30, height: 30, alignItems: 'center', justifyContent: 'center',
    borderRadius: 15, borderBottomLeftRadius: 2, transform: [{ rotate: '-45deg' }],
    borderWidth: 2, borderColor: colors.surface,
    shadowColor: '#000', shadowOffset: { width: -2, height: 2 }, shadowOpacity: 0.28, shadowRadius: 4, elevation: 4,
  },
  score: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', transform: [{ rotate: '45deg' }] },
  badge: {
    position: 'absolute', top: 1, right: 0, width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.32, shadowRadius: 3, elevation: 5,
  },
});
