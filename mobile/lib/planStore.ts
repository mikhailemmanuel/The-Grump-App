/**
 * Saved plans: conversations, folders and confirmed routes. Kept on the device, so
 * they survive a reload. Screens read it with usePlans() and change it with the
 * functions below.
 */
import { useSyncExternalStore } from 'react';
import * as data from './dataSource';
import * as localStore from './localStore';
import { createStore } from './storage';
import { ROUTE_READY, rulePlanner } from './planner/rulePlanner';
import type { Itinerary, Pending, PlanMessage, Planner, PlannerMessage } from './planner/types';

/** Swap this for a server-backed planner when there is one. */
const planner: Planner = rulePlanner;

export interface Chat {
  id: string;
  title: string;
  folderId: string | null;
  city?: string;
  messages: PlanMessage[];
  pending?: Pending;
  /** The itinerary the user confirmed. */
  route?: Itinerary;
}

export interface Folder { id: string; name: string; collapsed?: boolean }

interface PlanState {
  chats: Chat[];
  folders: Folder[];
  /** No open chat means a blank new plan; it is saved once something is sent. */
  activeId: string | null;
}

const EMPTY: PlanState = { chats: [], folders: [], activeId: null };
const KEY = 'plans_v1';
const store = createStore('foodgrump-plan');
const listeners = new Set<() => void>();
let state: PlanState | undefined;

function load(): PlanState {
  try {
    const saved = JSON.parse(store.getString(KEY) ?? 'null') as Partial<PlanState> | null;
    if (Array.isArray(saved?.chats) && Array.isArray(saved.folders)) {
      return { chats: saved.chats, folders: saved.folders, activeId: saved.activeId ?? null };
    }
  } catch (e) {
    console.warn('Saved plans could not be read', e);
  }
  return EMPTY;
}

function getState(): PlanState {
  state ??= load();
  return state;
}

function update(change: Partial<PlanState>): void {
  state = { ...getState(), ...change };
  try {
    store.set(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Plans could not be saved', e);
  }
  listeners.forEach((notify) => notify());
}

function updateChat(id: string, change: (chat: Chat) => Partial<Chat>): void {
  update({ chats: getState().chats.map((c) => (c.id === id ? { ...c, ...change(c) } : c)) });
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function usePlans(): PlanState {
  // Pages are pre-rendered without storage, so they start out empty.
  return useSyncExternalStore(subscribe, getState, () => EMPTY);
}

const newId = () => Math.random().toString(36).slice(2, 10);
const fromPlanner = (m: PlannerMessage): PlanMessage => ({ role: 'planner', ...m });

// ── Conversation ─────────────────────────────────────────────────────
function startChat(text: string): Chat {
  const title = text.length > 42 ? `${text.slice(0, 42).trimEnd()}…` : text;
  const chat: Chat = { id: newId(), title, folderId: null, messages: [] };
  update({ chats: [chat, ...getState().chats], activeId: chat.id });
  return chat;
}

function latestItinerary(messages: PlanMessage[]): number {
  return messages.map((m) => m.type).lastIndexOf('itinerary');
}

/** Sends a message in the open plan, starting one if needed. Resolves when the reply is in. */
export async function sendMessage(input: string): Promise<{ savedPlace: boolean }> {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) return { savedPlace: false };
  const chat = getState().chats.find((c) => c.id === getState().activeId) ?? startChat(text);
  const { id, city, pending } = chat;

  // Answering a question fills in its choice, whether it was tapped or typed.
  const last = chat.messages[chat.messages.length - 1];
  const messages = last?.type === 'choices' && last.options.includes(text)
    ? [...chat.messages.slice(0, -1), { ...last, picked: text }]
    : chat.messages;
  updateChat(id, () => ({ messages: [...messages, { role: 'user', type: 'text', text }] }));

  try {
    const [cities, venues] = await Promise.all([data.getCities(), data.getVenues({ limit: 1000 })]);
    const reply = await planner({ text, messages, city, pending, guide: { cities, venues: venues.items } });
    for (const place of reply.save ?? []) {
      if (place.custom) localStore.addCustomPlace(place);
      localStore.setWantToGo(place.id, true);
    }
    updateChat(id, (c) => ({ city: reply.city ?? c.city, pending: reply.pending }));
    if (reply.confirm) confirmLatest(id);
    updateChat(id, (c) => ({ messages: [...c.messages, ...reply.messages.map(fromPlanner)] }));
    return { savedPlace: !!reply.save?.length };
  } catch (e) {
    console.warn('Planner failed', e);
    updateChat(id, (c) => ({
      messages: [...c.messages, fromPlanner({ type: 'text', text: "That didn't go through. Please send it again." })],
    }));
    return { savedPlace: false };
  }
}

function confirmLatest(id: string): void {
  updateChat(id, ({ messages }) => {
    const index = latestItinerary(messages);
    const message = messages[index];
    if (message?.type !== 'itinerary') return {};
    return {
      route: message.itinerary,
      messages: messages.map((m, i) => (i === index ? { ...message, confirmed: true } : m)),
    };
  });
}

/** Turns the latest itinerary into this plan's route. */
export function confirmItinerary(id: string): void {
  confirmLatest(id);
  say(id, { type: 'route-ready', text: ROUTE_READY });
}

export function say(id: string, message: PlannerMessage): void {
  updateChat(id, (c) => ({ messages: [...c.messages, fromPlanner(message)] }));
}

// ── Organizing plans ─────────────────────────────────────────────────
/** Opens a saved plan, or a blank one with null. */
export function openChat(id: string | null): void { update({ activeId: id }); }

export function renameChat(id: string, title: string): void {
  if (title.trim()) updateChat(id, () => ({ title: title.trim() }));
}

export function moveChat(id: string, folderId: string | null): void { updateChat(id, () => ({ folderId })); }

export function deleteChat(id: string): void {
  const { chats, activeId } = getState();
  update({ chats: chats.filter((c) => c.id !== id), activeId: activeId === id ? null : activeId });
}

export function addFolder(): string {
  const folder = { id: newId(), name: 'New folder' };
  update({ folders: [...getState().folders, folder] });
  return folder.id;
}

export function updateFolder(id: string, change: Partial<Omit<Folder, 'id'>>): void {
  update({ folders: getState().folders.map((f) => (f.id === id ? { ...f, ...change } : f)) });
}

/** Removes the folder and keeps its plans. */
export function deleteFolder(id: string): void {
  const { chats, folders } = getState();
  update({
    folders: folders.filter((f) => f.id !== id),
    chats: chats.map((c) => (c.folderId === id ? { ...c, folderId: null } : c)),
  });
}
