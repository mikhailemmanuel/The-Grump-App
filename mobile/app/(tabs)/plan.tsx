import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { confirmItinerary, openChat, say, sendMessage, usePlans } from '../../lib/planStore';
import { CHANGE_PROMPT } from '../../lib/planner/rulePlanner';
import type { PlanMessage } from '../../lib/planner/types';
import { colors, serif } from '../../lib/theme';
import MessageBubble from '../../components/plan/MessageBubble';
import PlansDrawer from '../../components/plan/PlansDrawer';

const GREETING: PlanMessage = {
  role: 'planner',
  type: 'text',
  text: "Hi, I'm your FoodGrump planner. Name a city and what you're after: a walkable day of food, a specific place, or somewhere you love and want to save.",
};
const ADD_PLACE = 'Add a place I love';
const SUGGESTIONS = [
  'Plan a breakfast-to-dinner walk in Tokyo', 'Best sushi in New York', 'Coffee, lunch & dinner in London', ADD_PLACE,
];

export default function PlanScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { chats, activeId } = usePlans();
  const chat = chats.find((c) => c.id === activeId);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const thread = useRef<ScrollView>(null);
  const input = useRef<TextInput>(null);

  const messages = [GREETING, ...(chat?.messages ?? [])];
  const currentItinerary = messages.map((m) => m.type).lastIndexOf('itinerary');

  const send = async (text: string) => {
    if (sending || !text.trim()) return;
    setDraft('');
    setSending(true);
    const { savedPlace } = await sendMessage(text);
    if (savedPlace) queryClient.invalidateQueries({ queryKey: ['user-want-to-go'] });
    setSending(false);
  };

  const suggest = (text: string) => {
    if (text !== ADD_PLACE) {
      send(text);
      return;
    }
    setDraft('Add ');
    input.current?.focus();
  };

  const subtitle = chat && [chat.city, chat.route && 'route ready'].filter(Boolean).join(' · ');

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.bar}>
        <TouchableOpacity
          style={styles.barButton}
          onPress={() => setDrawerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Your plans"
        >
          <Ionicons name="menu" size={18} color={colors.inkSoft} />
        </TouchableOpacity>
        <View style={styles.barText}>
          <Text style={styles.title} numberOfLines={1}>{chat?.title ?? 'New plan'}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        <TouchableOpacity
          style={styles.barButton}
          onPress={() => openChat(null)}
          accessibilityRole="button"
          accessibilityLabel="New plan"
        >
          <Ionicons name="create-outline" size={18} color={colors.inkSoft} />
        </TouchableOpacity>
      </View>

      <ScrollView
        // A fresh list per plan, so each one opens at its latest message.
        key={activeId ?? 'new'}
        ref={thread}
        style={styles.fill}
        contentContainerStyle={styles.thread}
        onContentSizeChange={() => thread.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        aria-live="polite"
      >
        {messages.map((message, i) => (
          <MessageBubble
            key={i}
            message={message}
            continued={messages[i - 1]?.role === 'planner'}
            isLast={i === messages.length - 1}
            isCurrentItinerary={i === currentItinerary}
            onChoose={send}
            onOpenVenue={(id) => router.push(`/venue/${id}`)}
            onConfirm={() => chat && confirmItinerary(chat.id)}
            onChange={() => {
              if (chat) say(chat.id, { type: 'text', text: CHANGE_PROMPT });
              input.current?.focus();
            }}
            onShowRoute={() => chat && router.navigate({ pathname: '/explore', params: { plan: chat.id } })}
          />
        ))}
      </ScrollView>

      <View style={styles.composer}>
        {!chat && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.suggestions}
            contentContainerStyle={styles.suggestionRow}
            keyboardShouldPersistTaps="handled"
          >
            {SUGGESTIONS.map((s) => (
              <TouchableOpacity key={s} style={styles.suggestion} onPress={() => suggest(s)} accessibilityRole="button">
                <Text style={styles.suggestionText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
        <View style={styles.inputRow}>
          <TextInput
            ref={input}
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => send(draft)}
            blurOnSubmit={false}
            returnKeyType="send"
            maxLength={300}
            placeholder="Plan a day, find or add a place"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Message the planner"
          />
          <TouchableOpacity
            style={[styles.send, !draft.trim() && styles.sendOff]}
            onPress={() => send(draft)}
            disabled={sending || !draft.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            <Ionicons name="send" size={16} color={draft.trim() ? '#FFFFFF' : colors.inkFaint} />
          </TouchableOpacity>
        </View>
      </View>

      {drawerOpen && <PlansDrawer onClose={() => setDrawerOpen(false)} />}
    </KeyboardAvoidingView>
  );
}

// Long lines are hard to follow on a wide window, so the conversation keeps to a column.
const column = { width: '100%', maxWidth: 680, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  barButton: {
    width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  barText: { flex: 1, minWidth: 0 },
  title: { fontFamily: serif, fontSize: 16, fontWeight: '600', color: colors.ink },
  subtitle: { fontSize: 11.5, fontWeight: '600', color: colors.inkSoft },
  thread: { ...column, padding: 14, gap: 13 },
  composer: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 9 },
  suggestions: { ...column, flexGrow: 0 },
  suggestionRow: { gap: 7, paddingHorizontal: 12, paddingBottom: 9 },
  suggestion: {
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
    borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12,
  },
  suggestionText: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft },
  inputRow: { ...column, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  input: {
    // 16px keeps iOS browsers from zooming in on focus.
    flex: 1, minWidth: 0, fontSize: 16, color: colors.ink, backgroundColor: colors.paper,
    borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14,
  },
  send: { width: 42, height: 42, borderRadius: 11, backgroundColor: colors.pine, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: colors.surface2 },
});
