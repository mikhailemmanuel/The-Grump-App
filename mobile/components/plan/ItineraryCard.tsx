import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { formatDistance, formatMinutes, routeLegs, routeSummary, type Leg } from '../../lib/planner/geo';
import type { Itinerary, PlanStop } from '../../lib/planner/types';
import { colors, serif } from '../../lib/theme';
import { scoreColor } from '../PlaceCard';
import RouteStopPin from '../RouteStopPin';

interface Props {
  itinerary: Itinerary;
  confirmed?: boolean;
  /** False once a newer version replaced this one. */
  current: boolean;
  onOpen: (venueId: string) => void;
  onConfirm: () => void;
  onChange: () => void;
}

function legText(leg: Leg, a: PlanStop, b: PlanStop): string {
  if (leg.minutes == null) return `↳ about ${formatDistance(leg.meters)}, better by car or transit`;
  const walk = `↳ ~${formatMinutes(leg.minutes)} walk, ${formatDistance(leg.meters)}`;
  return a.venueId && b.venueId ? walk : `${walk}, depending on your pick`;
}

export default function ItineraryCard({ itinerary, confirmed, current, onOpen, onConfirm, onChange }: Props) {
  const { stops } = itinerary;
  const legs = routeLegs(stops);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>A day in {itinerary.city}</Text>
        <Text style={styles.summary}>{routeSummary(stops)}</Text>
      </View>

      {stops.map((stop, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Text style={styles.leg}>{legText(legs[i - 1], stops[i - 1], stop)}</Text>}
          <TouchableOpacity
            style={styles.stop}
            disabled={!stop.venueId}
            onPress={() => stop.venueId && onOpen(stop.venueId)}
            accessibilityRole={stop.venueId ? 'button' : undefined}
          >
            <RouteStopPin number={i + 1} open={!stop.venueId} />
            <View style={styles.body}>
              <Text style={styles.kind}>{stop.label}</Text>
              <Text style={[styles.name, !stop.venueId && styles.openName]}>{stop.name}</Text>
              <Text style={styles.sub}>{stop.sub}</Text>
            </View>
            {stop.score != null && (
              <View style={[styles.score, { backgroundColor: scoreColor(stop.score) }]}>
                <Text style={styles.scoreText}>{stop.score}</Text>
              </View>
            )}
          </TouchableOpacity>
        </React.Fragment>
      ))}

      {stops.length > 1 && (
        <Text style={styles.note}>Times are estimates from straight-line distance, not street directions.</Text>
      )}

      {current && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.confirm, confirmed && styles.confirmed]}
            onPress={onConfirm}
            disabled={confirmed}
            accessibilityRole="button"
          >
            <Text style={[styles.buttonText, styles.confirmText]}>{confirmed ? 'Confirmed ✓' : 'Looks good'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={onChange} accessibilityRole="button">
            <Text style={styles.buttonText}>Change something</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: 14, overflow: 'hidden',
  },
  head: { paddingVertical: 11, paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  title: { fontFamily: serif, fontSize: 17, fontWeight: '600', color: colors.ink },
  summary: { fontSize: 12.5, color: colors.inkSoft, marginTop: 2 },
  leg: { fontSize: 11.5, color: colors.inkSoft, paddingLeft: 52, paddingRight: 13, paddingVertical: 3 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingHorizontal: 13 },
  body: { flex: 1, minWidth: 0 },
  kind: { fontSize: 10, letterSpacing: 0.9, textTransform: 'uppercase', fontWeight: '700', color: colors.inkSoft },
  name: { fontFamily: serif, fontSize: 16, lineHeight: 20, fontWeight: '600', color: colors.ink },
  openName: { fontStyle: 'italic', color: colors.inkSoft },
  sub: { fontSize: 12, color: colors.inkSoft, marginTop: 1 },
  score: { minWidth: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  scoreText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  note: { fontSize: 11.5, color: colors.inkSoft, paddingHorizontal: 13, paddingTop: 6, paddingBottom: 11 },
  actions: {
    flexDirection: 'row', gap: 8, paddingVertical: 11, paddingHorizontal: 13,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  button: {
    flex: 1, alignItems: 'center', paddingVertical: 11, paddingHorizontal: 8,
    borderRadius: 10, borderWidth: 1.5, borderColor: colors.pine,
  },
  buttonText: { fontSize: 13, fontWeight: '700', color: colors.pine },
  confirm: { backgroundColor: colors.pine },
  confirmText: { color: '#FFFFFF' },
  confirmed: { opacity: 0.6 },
});
