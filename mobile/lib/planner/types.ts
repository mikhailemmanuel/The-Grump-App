import type { VenueOut } from '../types';

export type StopKind = 'breakfast' | 'coffee' | 'lunch' | 'dessert' | 'drinks' | 'dinner' | 'hotel';
export type Spread = 'walkable' | 'wide';

export interface PlanStop {
  kind: StopKind;
  label: string;
  /** Missing on an open stop: the guide doesn't rate these, and lat/lng is only a guess on the way. */
  venueId?: string;
  name: string;
  sub: string;
  score?: number;
  lat: number;
  lng: number;
}

export interface Itinerary {
  city: string;
  spread: Spread;
  stops: PlanStop[];
  /** Venues already swapped out, so asking for another doesn't bring them straight back. */
  passed: string[];
}

export type PlannerMessage =
  | { type: 'text'; text: string }
  | { type: 'choices'; text: string; options: string[]; picked?: string }
  | { type: 'places'; ids: string[] }
  | { type: 'itinerary'; itinerary: Itinerary; confirmed?: boolean }
  | { type: 'route-ready'; text: string };

export type PlanMessage =
  | { role: 'user'; type: 'text'; text: string }
  | ({ role: 'planner' } & PlannerMessage);

/** What the planner is waiting to hear back about. */
export type Pending =
  | { await: 'city'; kinds: StopKind[] }
  | { await: 'spread'; kinds: StopKind[]; city: string }
  | { await: 'place-name' }
  | { await: 'place-city'; name: string };

export interface PlannerRequest {
  text: string;
  /** The conversation before this message. */
  messages: PlanMessage[];
  /** City this conversation is about, if one came up. */
  city?: string;
  pending?: Pending;
  guide: { cities: string[]; venues: VenueOut[] };
}

export interface PlannerReply {
  messages: PlannerMessage[];
  city?: string;
  pending?: Pending;
  /** The user accepted the latest itinerary. */
  confirm?: boolean;
  /** Places to put on Want to Go. Ones the guide doesn't know have custom set. */
  save?: VenueOut[];
}

/**
 * One turn of the conversation. The app only depends on this, so a server-backed
 * planner can replace the rule-based one in planStore.ts without touching the screens.
 */
export type Planner = (request: PlannerRequest) => Promise<PlannerReply>;
