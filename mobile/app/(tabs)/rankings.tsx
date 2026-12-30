import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { EntityType } from '../../lib/types';
import { useCities, useCityRankings, useCityCounts } from '../../lib/hooks';
import { colors, serif } from '../../lib/theme';
import ErrorState from '../../components/ErrorState';
import FilterRow from '../../components/FilterRow';
import LoadingState from '../../components/LoadingState';
import PlaceCard from '../../components/PlaceCard';
import SegmentedControl from '../../components/SegmentedControl';

const TYPES: { key: EntityType; label: string }[] = [
  { key: 'restaurant', label: 'Restaurants' },
  { key: 'hotel', label: 'Hotels' },
];
const COSTS = [0, 1, 2, 3, 4].map((c) => ({ key: c, label: c === 0 ? 'Any' : '$'.repeat(c) }));
const RATINGS = [0, 70, 80, 90].map((r) => ({ key: r, label: r === 0 ? 'Any' : `${r}+` }));
const ALL = 'All';

export default function RankingsScreen() {
  const [pickedCity, setPickedCity] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [entityType, setEntityType] = useState<EntityType>('restaurant');
  const [pickedCuisine, setPickedCuisine] = useState(ALL);
  const [costs, setCosts] = useState<number[]>([]);
  const [minRating, setMinRating] = useState(0);

  const { data: cities, isLoading: citiesLoading, error: citiesError, refetch: refetchCities } = useCities();
  const { data: counts } = useCityCounts();
  const city = pickedCity || cities?.[0] || '';
  const { data: rankings, isLoading, error, refetch } = useCityRankings(city, entityType);

  const isRestaurants = entityType === 'restaurant';

  // This city's cuisines, most common first.
  const cuisines = useMemo(() => {
    const freq = new Map<string, number>();
    for (const { venue } of rankings ?? []) {
      for (const c of venue.cuisine_tags ?? []) freq.set(c, (freq.get(c) ?? 0) + 1);
    }
    return [ALL, ...[...freq.keys()].sort((a, b) => freq.get(b)! - freq.get(a)!)];
  }, [rankings]);
  // A cuisine picked in one city may not exist in the next one.
  const cuisine = isRestaurants && cuisines.includes(pickedCuisine) ? pickedCuisine : ALL;

  const list = (rankings ?? []).filter(({ venue, composite_score }) =>
    (cuisine === ALL || (venue.cuisine_tags ?? []).includes(cuisine)) &&
    (costs.length === 0 || costs.includes(venue.price_level ?? 0)) &&
    // Compare the rounded score, since that is the number on the card.
    Math.round(composite_score) >= minRating);

  const toggleCost = (c: number) => {
    if (c === 0) setCosts([]);
    else setCosts((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  };

  return (
    <View style={styles.container}>
      {/* Sits outside the list, so it stays put while the list scrolls. */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.picker}
          onPress={() => setPickerOpen(!pickerOpen)}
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
                <Text style={styles.cityCount}>{counts?.[c]}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <SegmentedControl options={TYPES} value={entityType} onChange={setEntityType} />

        {isRestaurants && cuisines.length > 1 && (
          <FilterRow
            label="Cuisine"
            options={cuisines.map((c) => ({ key: c, label: c }))}
            isOn={(c) => c === cuisine}
            onPress={setPickedCuisine}
          />
        )}
        <FilterRow
          label="Cost"
          options={COSTS}
          isOn={(c) => (c === 0 ? costs.length === 0 : costs.includes(c))}
          onPress={toggleCost}
        />
        <FilterRow label="Rating" options={RATINGS} isOn={(r) => r === minRating} onPress={setMinRating} />
      </View>

      {isLoading || citiesLoading ? (
        <LoadingState />
      ) : error || citiesError ? (
        <ErrorState
          message="Failed to load rankings"
          onRetry={() => (citiesError ? refetchCities() : refetch())}
        />
      ) : (
        <FlatList
          // Start from the top when the city or type changes.
          key={`${city}-${entityType}`}
          data={list}
          keyExtractor={(item) => item.venue.id}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => <PlaceCard venue={item.venue} rank={item.rank} />}
          ListHeaderComponent={
            <View style={styles.listHead}>
              <Text style={styles.listLabel}>Ranked</Text>
              <Text style={styles.listCount}>{list.length} {list.length === 1 ? 'place' : 'places'}</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {rankings?.length ? 'Nothing matches these filters' : `No places in ${city} yet`}
              </Text>
              {rankings?.length ? (
                <Text style={styles.emptyText}>
                  {isRestaurants ? 'Loosen the cuisine, cost, or rating.' : 'Loosen the cost or rating.'}
                </Text>
              ) : null}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  header: {
    zIndex: 1, backgroundColor: colors.paper, paddingBottom: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3,
  },
  picker: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12,
    paddingVertical: 11, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
  },
  city: { flex: 1, fontFamily: serif, fontSize: 16, fontWeight: '600', color: colors.ink },
  cityList: {
    maxHeight: 260, marginHorizontal: 16, marginTop: 4,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
  },
  cityOption: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  cityOptionText: { fontSize: 14, color: colors.ink },
  cityOptionActive: { color: colors.pine, fontWeight: '700' },
  cityCount: { fontSize: 12, color: colors.inkFaint },
  listHead: {
    flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 12, marginBottom: 8,
  },
  listLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.inkFaint,
  },
  listCount: { fontSize: 11, fontWeight: '600', color: colors.inkFaint },
  empty: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: serif, fontSize: 17, color: colors.inkSoft, marginBottom: 6, textAlign: 'center' },
  emptyText: { fontSize: 13.5, color: colors.inkFaint, textAlign: 'center' },
});
