import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth';
import { useUserWantToGo, useUserVisited } from '../../lib/hooks';
import { USE_LOCAL_DATA } from '../../lib/config';
import type { Verdict, VisitedPlace } from '../../lib/types';
import { colors, serif } from '../../lib/theme';
import ErrorState from '../../components/ErrorState';
import FilterRow from '../../components/FilterRow';
import LoadingState from '../../components/LoadingState';
import PlaceCard from '../../components/PlaceCard';
import SegmentedControl from '../../components/SegmentedControl';

type ListTab = 'want' | 'visited';
type TypeFilter = 'all' | 'restaurant' | 'hotel';
type VerdictFilter = 'all' | Verdict | 'none';

const TABS: { key: ListTab; label: string }[] = [
  { key: 'want', label: 'Want to Go' },
  { key: 'visited', label: 'Visited' },
];
const TYPES: { key: TypeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'restaurant', label: 'Restaurants' },
  { key: 'hotel', label: 'Hotels' },
];
const VERDICTS: { key: VerdictFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'go_back', label: 'Go back' },
  { key: 'iffy', label: 'Iffy' },
  { key: 'would_not_go_back', label: 'Skip' },
  { key: 'none', label: 'No verdict' },
];
const ALL_CITIES = 'All';

// The route is still /profile so existing links to the live site keep working.
export default function MyListScreen() {
  const { user, isLoggedIn, logout } = useAuth();
  const wantQuery = useUserWantToGo();
  const visitedQuery = useUserVisited();

  const [tab, setTab] = useState<ListTab>('want');
  const [type, setType] = useState<TypeFilter>('all');
  const [pickedCity, setPickedCity] = useState(ALL_CITIES);
  const [verdict, setVerdict] = useState<VerdictFilter>('all');

  // In offline mode there's no account, so lists live on the device.
  if (!USE_LOCAL_DATA && (!isLoggedIn || !user)) {
    return (
      <View style={[styles.container, styles.empty, { justifyContent: 'center' }]}>
        <Text style={styles.emptyTitle}>Sign in to view your list</Text>
        <Text style={styles.emptyText}>Keep track of where you want to go and where you've been.</Text>
      </View>
    );
  }

  const isWant = tab === 'want';
  const { isLoading, error, refetch } = isWant ? wantQuery : visitedQuery;
  const visited = visitedQuery.data ?? [];
  const all: VisitedPlace[] = isWant ? (wantQuery.data ?? []).map((venue) => ({ venue })) : visited;

  const cities = [ALL_CITIES, ...[...new Set(visited.map((p) => p.venue.city))].sort()];
  // The picked city can drop out once its last visit is removed.
  const city = cities.includes(pickedCity) ? pickedCity : ALL_CITIES;

  const list = all.filter((p) =>
    (type === 'all' || p.venue.entity_type === type) &&
    (isWant || (
      (city === ALL_CITIES || p.venue.city === city) &&
      (verdict === 'all' || (p.verdict ?? 'none') === verdict)
    )));

  const empty = all.length
    ? { title: 'Nothing matches these filters', text: 'Loosen the filters above.' }
    : isWant
      ? { title: 'Nothing here yet', text: 'Tap Want to Go on any place to add it here.' }
      : { title: 'No visits logged yet', text: 'Open a place and mark it visited or leave a verdict.' };

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <View style={styles.avatar}>
          <Ionicons name="bookmark" size={24} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{USE_LOCAL_DATA ? 'My List' : user?.display_name}</Text>
          <Text style={styles.sub}>{USE_LOCAL_DATA ? 'Saved on this device' : user?.email}</Text>
        </View>
        {!USE_LOCAL_DATA && (
          <TouchableOpacity style={{ padding: 8 }} onPress={logout} accessibilityLabel="Log out">
            <Ionicons name="log-out-outline" size={22} color={colors.inkSoft} />
          </TouchableOpacity>
        )}
      </View>

      <SegmentedControl options={TABS} value={tab} onChange={setTab} />

      <View style={styles.filters}>
        {!isWant && (
          <FilterRow
            label="City"
            options={cities.map((c) => ({ key: c, label: c }))}
            isOn={(c) => c === city}
            onPress={setPickedCity}
          />
        )}
        <FilterRow label="Type" options={TYPES} isOn={(t) => t === type} onPress={setType} />
        {!isWant && (
          <FilterRow label="Verdict" options={VERDICTS} isOn={(v) => v === verdict} onPress={setVerdict} />
        )}
      </View>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message="Failed to load your list" onRetry={() => refetch()} />
      ) : (
        <FlatList
          key={tab}
          data={list}
          keyExtractor={(p) => p.venue.id}
          renderItem={({ item }) => (
            <PlaceCard
              venue={item.venue}
              showCity
              verdict={isWant ? undefined : item.verdict ?? null}
            />
          )}
          contentContainerStyle={{ paddingTop: 6, paddingBottom: 24 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{empty.title}</Text>
              <Text style={styles.emptyText}>{empty.text}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  avatar: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: colors.pine,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontFamily: serif, fontSize: 20, fontWeight: '600', color: colors.ink },
  sub: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
  filters: { paddingBottom: 6 },
  empty: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: serif, fontSize: 17, color: colors.inkSoft, marginBottom: 6, textAlign: 'center' },
  emptyText: { fontSize: 13.5, color: colors.inkFaint, textAlign: 'center' },
});
