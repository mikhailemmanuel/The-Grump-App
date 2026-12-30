import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import type { Verdict, VenueOut } from '../lib/types';
import { colors, serif } from '../lib/theme';

const VERDICT_CHIPS: Record<Verdict, { label: string; color: string; backgroundColor: string }> = {
  go_back: { label: 'Go back', color: colors.pine, backgroundColor: '#D6E5E1' },
  iffy: { label: 'Iffy', color: '#8A5F1C', backgroundColor: '#F4E9D0' },
  would_not_go_back: { label: 'Skip', color: '#B91C1C', backgroundColor: '#FADEDE' },
};

const MEDALS = ['①', '②', '③'];

export function scoreColor(score: number): string {
  if (score >= 90) return colors.scoreHigh;
  if (score >= 80) return colors.scoreMid;
  return colors.scoreLow;
}

interface Props {
  venue: VenueOut;
  /** City rank to show on the left. */
  rank?: number;
  /** Show the city instead of the neighborhood, for lists that span cities. */
  showCity?: boolean;
  /** Your verdict; null means visited with no verdict yet. */
  verdict?: Verdict | null;
}

export default function PlaceCard({ venue, rank, showCity, verdict }: Props) {
  const router = useRouter();
  const score = Math.round(venue.composite_score ?? 0);
  const price = venue.price_level ?? 0;
  const tags = venue.entity_type === 'hotel'
    ? (venue.hotel_brand ? [venue.hotel_brand] : [])
    : venue.cuisine_tags ?? [];
  const medal = rank ? MEDALS[rank - 1] : undefined;
  const chip = verdict ? VERDICT_CHIPS[verdict] : undefined;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/venue/${venue.id}`)}
      activeOpacity={0.7}
    >
      {rank ? <Text style={[styles.rank, medal && styles.medal]}>{medal ?? `#${rank}`}</Text> : null}
      <View style={styles.body}>
        <Text style={styles.name}>{venue.name}</Text>
        <Text style={styles.meta}>
          {showCity ? venue.city : venue.neighborhood ?? venue.city}
          {price > 0 && (
            <> · <Text style={styles.dots}>{'●'.repeat(price) + '○'.repeat(4 - price)}</Text></>
          )}
        </Text>
        <View style={styles.tags}>
          {chip && (
            <Text style={[styles.tag, styles.verdict, { color: chip.color, backgroundColor: chip.backgroundColor }]}>
              {chip.label}
            </Text>
          )}
          {verdict === null && <Text style={[styles.tag, styles.verdict]}>No verdict yet</Text>}
          {tags.slice(0, 3).map((t) => <Text key={t} style={styles.tag}>{t}</Text>)}
        </View>
      </View>
      <View style={[styles.score, { backgroundColor: scoreColor(score) }]}>
        <Text style={styles.scoreText}>{score > 0 ? score : '–'}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginHorizontal: 16, marginBottom: 10,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16,
    shadowColor: colors.ink, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 1,
  },
  rank: { minWidth: 26, textAlign: 'center', fontFamily: serif, fontWeight: '700', fontSize: 15, color: colors.inkFaint },
  medal: { fontSize: 18, color: colors.brass },
  body: { flex: 1, minWidth: 0 },
  name: { fontFamily: serif, fontWeight: '600', fontSize: 18, lineHeight: 22, color: colors.ink, marginBottom: 3 },
  meta: { fontSize: 12.5, color: colors.inkSoft, marginBottom: 7 },
  dots: { color: colors.pine, letterSpacing: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tag: {
    fontSize: 10.5, color: colors.inkSoft, backgroundColor: colors.surface2,
    borderRadius: 5, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 2,
  },
  verdict: { fontWeight: '700' },
  score: { minWidth: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  scoreText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
