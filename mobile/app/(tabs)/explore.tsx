import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVenues, useCities } from '../../lib/hooks';
import { withCoords } from '../../lib/mapPlaces';
import { colors, serif } from '../../lib/theme';
import ErrorState from '../../components/ErrorState';
import { PIN_KINDS } from '../../components/MapPin';
import SegmentedControl from '../../components/SegmentedControl';
import VenueMap from '../../components/VenueMap';

type Show = 'all' | 'restaurant' | 'hotel';

const SHOW: { key: Show; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'restaurant', label: 'Eat' },
  { key: 'hotel', label: 'Stay' },
];

export default function ExploreScreen() {
  const router = useRouter();
  const [pickedCity, setPickedCity] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [show, setShow] = useState<Show>('all');

  const { data: cities, error: citiesError, refetch: refetchCities } = useCities();
  const city = pickedCity || cities?.[0] || '';
  const { data, isLoading, error, refetch } = useVenues(undefined, city || undefined, { limit: 100 });

  const places = useMemo(() => (city ? withCoords(data?.items ?? []) : []), [city, data]);
  const pins = show === 'all' ? places : places.filter((v) => v.entity_type === show);

  if (error || citiesError) {
    return (
      <ErrorState
        message="Failed to load places"
        onRetry={() => (citiesError ? refetchCities() : refetch())}
      />
    );
  }

  return (
    <View style={styles.container}>
      <VenueMap venues={pins} frame={places} onOpen={(id) => router.push(`/venue/${id}`)} />

      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setPickerOpen(!pickerOpen)}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel={`City: ${city}`}
          aria-expanded={pickerOpen}
        >
          <Ionicons name="location" size={16} color={colors.pine} />
          <Text style={styles.city}>{city}</Text>
          <Ionicons name={pickerOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.inkFaint} />
        </TouchableOpacity>

        {pickerOpen && (
          <ScrollView style={styles.cityList}>
            {(cities ?? []).map((c) => (
              <TouchableOpacity
                key={c}
                style={styles.cityOption}
                onPress={() => { setPickedCity(c); setPickerOpen(false); }}
                accessibilityRole="button"
              >
                <Text style={[styles.cityOptionText, c === city && styles.cityOptionActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <SegmentedControl options={SHOW} value={show} onChange={setShow} />

        {!isLoading && city !== '' && pins.length === 0 && (
          <Text style={styles.empty}>
            No {show === 'all' ? 'places' : show === 'hotel' ? 'hotels' : 'restaurants'} in {city} yet
          </Text>
        )}
      </View>

      <View style={styles.legend}>
        {(['restaurant', 'hotel'] as const).map((type) => (
          <View key={type} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: PIN_KINDS[type].color }]}>
              <Ionicons name={PIN_KINDS[type].icon} size={10} color="#FFFFFF" />
            </View>
            <Text style={styles.legendText}>{type === 'restaurant' ? 'Restaurants' : 'Hotels'}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper, overflow: 'hidden' },
  controls: {
    position: 'absolute', top: 0, left: 0, right: 0, marginHorizontal: 'auto', maxWidth: 480,
    pointerEvents: 'box-none',
  },
  picker: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12,
    paddingVertical: 11, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3,
  },
  city: { flex: 1, fontFamily: serif, fontSize: 16, fontWeight: '600', color: colors.ink },
  cityList: {
    maxHeight: 260, marginHorizontal: 16, marginTop: 4,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
  },
  cityOption: {
    paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  cityOptionText: { fontSize: 14, color: colors.ink },
  cityOptionActive: { color: colors.pine, fontWeight: '700' },
  empty: {
    alignSelf: 'center', marginTop: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, overflow: 'hidden',
    backgroundColor: colors.surface, color: colors.inkSoft, fontSize: 13,
  },
  legend: {
    position: 'absolute', left: 12, bottom: 62, gap: 5, paddingVertical: 8, paddingHorizontal: 11,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    pointerEvents: 'none',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  legendText: { fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
});
