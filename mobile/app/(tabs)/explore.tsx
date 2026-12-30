import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useVenues, useCities } from '../../lib/hooks';
import { withCoords } from '../../lib/mapPlaces';
import { routeSummary } from '../../lib/planner/geo';
import { usePlans } from '../../lib/planStore';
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
  // /explore?plan=<id> draws that plan's confirmed route.
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  const route = usePlans().chats.find((c) => c.id === plan)?.route;
  const city = route?.city || pickedCity || cities?.[0] || '';
  const { data, isLoading, error, refetch } = useVenues(undefined, city || undefined, { limit: 100 });

  const places = useMemo(() => (city ? withCoords(data?.items ?? []) : []), [city, data]);
  const showCity = (next: string) => {
    setPickedCity(next);
    if (plan) router.setParams({ plan: undefined });
  };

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
      <VenueMap
        venues={pins}
        frame={route?.stops ?? places}
        route={route?.stops}
        onOpen={(id) => router.push(`/venue/${id}`)}
      />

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
                onPress={() => { showCity(c); setPickerOpen(false); }}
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

      {route ? (
        <View style={styles.routeBar}>
          <View style={styles.routeText}>
            <Text style={styles.routeTitle} numberOfLines={1}>A day in {route.city}</Text>
            <Text style={styles.routeSummary}>{routeSummary(route.stops)}</Text>
            <Text style={styles.routeNote}>Estimates, not street directions.</Text>
          </View>
          <TouchableOpacity
            style={styles.clear}
            onPress={() => showCity(route.city)}
            accessibilityRole="button"
            accessibilityLabel="Clear route"
          >
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        </View>
      ) : (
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
      )}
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
  routeBar: {
    position: 'absolute', left: 12, right: 56, bottom: 58, maxWidth: 440,
    flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingHorizontal: 12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 12, elevation: 4,
  },
  routeText: { flex: 1, minWidth: 0 },
  routeTitle: { fontFamily: serif, fontSize: 15, fontWeight: '600', color: colors.ink },
  routeSummary: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
  routeNote: { fontSize: 11, color: colors.inkSoft, marginTop: 2 },
  clear: { borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12 },
  clearText: { fontSize: 12.5, fontWeight: '700', color: colors.inkSoft },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  legendText: { fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
});
