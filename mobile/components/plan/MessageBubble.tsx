import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVenue } from '../../lib/hooks';
import type { PlanMessage } from '../../lib/planner/types';
import { colors, serif } from '../../lib/theme';
import PlaceCard from '../PlaceCard';
import ItineraryCard from './ItineraryCard';

interface Props {
  message: PlanMessage;
  /** Follows another planner message, so the avatar isn't repeated. */
  continued: boolean;
  /** Last message in the thread, so its choices can still be answered. */
  isLast: boolean;
  /** The newest itinerary, so it can still be confirmed or changed. */
  isCurrentItinerary: boolean;
  onChoose: (option: string) => void;
  onOpenVenue: (id: string) => void;
  onConfirm: () => void;
  onChange: () => void;
  onShowRoute: () => void;
}

export default function MessageBubble(props: Props) {
  const { message } = props;
  if (message.role === 'user') {
    return (
      <View style={[styles.bubble, styles.user]}>
        <Text style={styles.userText}>{message.text}</Text>
      </View>
    );
  }
  return (
    <View style={styles.planner}>
      <View style={[styles.avatar, props.continued && { opacity: 0 }]}><Text style={styles.avatarText}>G</Text></View>
      <View style={styles.content}><PlannerContent {...props} /></View>
    </View>
  );
}

function PlannerContent({
  message, isLast, isCurrentItinerary, onChoose, onOpenVenue, onConfirm, onChange, onShowRoute,
}: Props) {
  switch (message.type) {
    case 'text':
      return <Bubble text={message.text} />;
    case 'choices':
      return (
        <>
          <Bubble text={message.text} />
          <View style={styles.options}>
            {message.options.map((option) => {
              const picked = option === message.picked;
              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.option, picked && styles.optionPicked, !isLast && !picked && styles.optionOff]}
                  onPress={() => onChoose(option)}
                  disabled={!isLast}
                  accessibilityRole="button"
                  aria-pressed={picked}
                >
                  <Text style={[styles.optionText, picked && styles.optionTextPicked]}>{option}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      );
    case 'places':
      return <View style={styles.places}>{message.ids.map((id) => <SavedPlace key={id} id={id} />)}</View>;
    case 'itinerary':
      return (
        <ItineraryCard
          itinerary={message.itinerary}
          confirmed={message.confirmed}
          current={isCurrentItinerary}
          onOpen={onOpenVenue}
          onConfirm={onConfirm}
          onChange={onChange}
        />
      );
    case 'route-ready':
      return (
        <>
          <Bubble text={message.text} />
          <TouchableOpacity style={styles.showRoute} onPress={onShowRoute} accessibilityRole="button">
            <Ionicons name="map" size={16} color="#FFFFFF" />
            <Text style={styles.showRouteText}>Show the route on Explore</Text>
          </TouchableOpacity>
        </>
      );
  }
}

function SavedPlace({ id }: { id: string }) {
  const { data: venue } = useVenue(id);
  return venue ? <PlaceCard venue={venue} showCity /> : null;
}

function Bubble({ text }: { text: string }) {
  return (
    <View style={[styles.bubble, styles.plannerBubble]}>
      <Text style={styles.plannerText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { borderRadius: 15, paddingVertical: 10, paddingHorizontal: 13 },
  user: { alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: colors.pine, borderBottomRightRadius: 5 },
  userText: { color: '#FFFFFF', fontSize: 14.5, lineHeight: 21 },
  planner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  avatar: {
    width: 26, height: 26, borderRadius: 13, marginTop: 6, backgroundColor: colors.brass,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontFamily: serif, fontSize: 13, fontWeight: '700' },
  content: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 8 },
  plannerBubble: {
    maxWidth: '100%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderBottomLeftRadius: 5,
  },
  plannerText: { color: colors.ink, fontSize: 14.5, lineHeight: 21 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { borderWidth: 1, borderColor: colors.pine, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 13 },
  optionPicked: { backgroundColor: colors.pine },
  optionOff: { opacity: 0.45 },
  optionText: { fontSize: 13, fontWeight: '600', color: colors.pine },
  optionTextPicked: { color: '#FFFFFF' },
  // The cards bring their own list margins, so pull them back to the bubble's edge.
  places: { alignSelf: 'stretch', marginHorizontal: -16, marginBottom: -10 },
  showRoute: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.pine,
    borderRadius: 11, paddingVertical: 12, paddingHorizontal: 15,
  },
  showRouteText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
