/** Picks and arranges the stops of a day. */
import type { VenueOut } from '../types';
import { distance, type Point } from './geo';
import { matchCount, STOPS, stopDef } from './parse';
import type { Itinerary, PlanStop, Spread, StopKind } from './types';

type Located = VenueOut & Point;
/** A stop before open stops are given a position. */
type Slot = { kind: StopKind; venue?: Located };

const score = (v: VenueOut) => v.composite_score ?? 0;
const price = (v: VenueOut) => v.price_level ?? 0;

/** Venues that suit this kind of stop, best score first. Empty for kinds the guide doesn't rate. */
function venuesFor(kind: StopKind, city: string, venues: VenueOut[]): Located[] {
  if (!stopDef(kind).rated) return [];
  const type = kind === 'hotel' ? 'hotel' : 'restaurant';
  return venues
    .filter((v): v is Located => v.city === city && v.entity_type === type && v.lat != null && v.lng != null)
    .sort((a, b) => score(b) - score(a));
}

/** Narrows to the usual price for the meal, unless that leaves nothing. */
function usualPrice(list: Located[], kind: StopKind, spread: Spread): Located[] {
  let narrowed = list;
  if (kind === 'breakfast' || kind === 'lunch') narrowed = list.filter((v) => price(v) > 0 && price(v) <= 2);
  if (kind === 'dinner' && spread === 'wide') narrowed = list.filter((v) => price(v) >= 3);
  return narrowed.length ? narrowed : list;
}

function nearest(list: Located[], to: Point): Located {
  return list.reduce((best, v) => (distance(v, to) < distance(best, to) ? v : best));
}

function pick(kinds: StopKind[], city: string, spread: Spread, venues: VenueOut[], first?: Located): Slot[] {
  const used = new Set<string>();
  let previous: Located | undefined;
  return kinds.map((kind) => {
    const free = usualPrice(venuesFor(kind, city, venues).filter((v) => !used.has(v.id)), kind, spread);
    if (!free.length) return { kind };
    const venue = !previous ? first ?? free[0] : spread === 'walkable' ? nearest(free, previous) : free[0];
    used.add(venue.id);
    previous = venue;
    return { kind, venue };
  });
}

function walkLength(slots: Slot[]): number {
  const placed = slots.flatMap((s) => (s.venue ? [s.venue] : []));
  return placed.slice(1).reduce((sum, v, i) => sum + distance(placed[i], v), 0);
}

/** Gives open stops a position on the way between their neighbours, so they can be drawn. */
function place(slots: Slot[], city: string, venues: VenueOut[]): PlanStop[] {
  const inCity = venues.filter((v): v is Located => v.city === city && v.lat != null && v.lng != null);
  const center = {
    lat: inCity.reduce((sum, v) => sum + v.lat, 0) / inCity.length,
    lng: inCity.reduce((sum, v) => sum + v.lng, 0) / inCity.length,
  };
  return slots.map(({ kind, venue }, i) => {
    const { label } = stopDef(kind);
    if (venue) {
      return {
        kind, label, venueId: venue.id, name: venue.name, sub: venue.neighborhood ?? city,
        score: Math.round(score(venue)), lat: venue.lat, lng: venue.lng,
      };
    }
    let from = i - 1;
    while (from >= 0 && !slots[from].venue) from -= 1;
    let to = i + 1;
    while (to < slots.length && !slots[to].venue) to += 1;
    const a = slots[from]?.venue;
    const b = slots[to]?.venue;
    let at: Point;
    if (a && b) {
      const t = (i - from) / (to - from);
      at = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    } else {
      // Nothing on one side: sit a few minutes away from the stop there is.
      const steps = (a ? i - from : b ? to - i : i) * 0.002;
      const base = a ?? b ?? center;
      at = { lat: base.lat + steps, lng: base.lng + steps };
    }
    return { kind, label, name: `${label}, your pick`, sub: 'Not rated by the guide. Choose one on the way.', ...at };
  });
}

export function buildItinerary(kinds: StopKind[], city: string, spread: Spread, venues: VenueOut[]): Itinerary {
  let slots = pick(kinds, city, spread, venues);
  if (spread === 'walkable') {
    // Try every place to start from and keep the shortest walk.
    const firstKind = kinds.find((k) => venuesFor(k, city, venues).length > 0);
    const starts = firstKind ? usualPrice(venuesFor(firstKind, city, venues), firstKind, spread) : [];
    for (const start of starts) {
      const option = pick(kinds, city, spread, venues, start);
      if (walkLength(option) < walkLength(slots)) slots = option;
    }
  }
  return { city, spread, stops: place(slots, city, venues), passed: [] };
}

function toSlots(itinerary: Itinerary, venues: VenueOut[]): Slot[] {
  return itinerary.stops.map((s) => ({
    kind: s.kind,
    venue: venues.find((v): v is Located => v.id === s.venueId && v.lat != null && v.lng != null),
  }));
}

/** The free venue that fits best at this position: closest to its neighbours, or top rated. */
function bestAt(list: Located[], slots: Slot[], index: number, spread: Spread): Located | undefined {
  const before = slots.slice(0, index).reverse().find((s) => s.venue)?.venue;
  const after = slots.slice(index + 1).find((s) => s.venue)?.venue;
  const around = [before, after].filter((v): v is Located => !!v);
  if (spread === 'wide' || !around.length) return list[0];
  const detour = (v: Located) => around.reduce((sum, n) => sum + distance(v, n), 0);
  return [...list].sort((a, b) => detour(a) - detour(b))[0];
}

export type SwapWant = 'cheaper' | 'fancier' | 'swap';

/** Replaces one stop and leaves the rest alone. Undefined when nothing else fits. */
export function swapStop(
  itinerary: Itinerary, index: number, want: SwapWant, venues: VenueOut[], wanted?: string[],
): Itinerary | undefined {
  const slots = toSlots(itinerary, venues);
  const { kind, venue: current } = slots[index];
  const inUse = new Set(slots.map((s) => s.venue?.id));
  let options = venuesFor(kind, itinerary.city, venues).filter((v) => !inUse.has(v.id));
  if (wanted) options = options.filter((v) => matchCount(v, wanted) === wanted.length);
  else if (want === 'cheaper') options = options.filter((v) => current && price(v) > 0 && price(v) < price(current));
  else if (want === 'fancier') options = options.filter((v) => current && price(v) > price(current));
  else options = usualPrice(options, kind, itinerary.spread);

  const fresh = options.filter((v) => !itinerary.passed.includes(v.id));
  const next = bestAt(fresh.length ? fresh : options, slots, index, itinerary.spread);
  if (!next) return undefined;
  slots[index] = { kind, venue: next };
  return {
    ...itinerary,
    stops: place(slots, itinerary.city, venues),
    // Once everything has been offered, start over.
    passed: [...(fresh.length ? itinerary.passed : []), ...(current ? [current.id] : [])],
  };
}

export function removeStop(itinerary: Itinerary, index: number, venues: VenueOut[]): Itinerary {
  const slots = toSlots(itinerary, venues).filter((_, i) => i !== index);
  return { ...itinerary, stops: place(slots, itinerary.city, venues) };
}

/** Adds a stop at an index, or at its usual time of day. */
export function addStop(itinerary: Itinerary, kind: StopKind, venues: VenueOut[], at?: number): Itinerary {
  const slots = toSlots(itinerary, venues);
  const time = (k: StopKind) => STOPS.findIndex((s) => s.kind === k);
  const later = slots.findIndex((s) => time(s.kind) > time(kind));
  const index = at ?? (later < 0 ? slots.length : later);
  const inUse = new Set(slots.map((s) => s.venue?.id));
  slots.splice(index, 0, { kind });
  const options = venuesFor(kind, itinerary.city, venues).filter((v) => !inUse.has(v.id));
  slots[index].venue = bestAt(usualPrice(options, kind, itinerary.spread), slots, index, itinerary.spread);
  return { ...itinerary, stops: place(slots, itinerary.city, venues) };
}

/** The priciest rated stop, for "make it cheaper" with no stop named. */
export function priciestStop(itinerary: Itinerary, venues: VenueOut[]): number {
  const prices = toSlots(itinerary, venues).map((s) => (s.venue ? price(s.venue) : -1));
  return prices.indexOf(Math.max(...prices));
}
