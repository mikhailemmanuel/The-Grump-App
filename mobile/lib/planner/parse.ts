/** Reads what a message is asking for. Pure text matching, no model involved. */
import type { VenueOut } from '../types';
import type { StopKind } from './types';

/** In the order they usually happen in a day. */
export const STOPS: { kind: StopKind; label: string; re: RegExp; rated: boolean }[] = [
  { kind: 'breakfast', label: 'Breakfast', re: /\b(breakfasts?|brunch)\b/, rated: true },
  { kind: 'coffee', label: 'Coffee', re: /\b(coffees?|cafes?|espresso|lattes?)\b/, rated: false },
  { kind: 'lunch', label: 'Lunch', re: /\b(lunch|midday)\b/, rated: true },
  { kind: 'dessert', label: 'Sweets', re: /\b(ice ?cream|gelato|desserts?|sweets?|baker(y|ies)|pastr(y|ies)|donuts?|cakes?)\b/, rated: false },
  { kind: 'drinks', label: 'Drinks', re: /\b(drinks?|bars?|cocktails?|wine|beers?|nightcap)\b/, rated: false },
  { kind: 'dinner', label: 'Dinner', re: /\b(dinner|supper|dine)\b/, rated: true },
  { kind: 'hotel', label: 'Hotel', re: /\b(hotels?|stay|lodging|rooms?)\b/, rated: true },
];

export function stopDef(kind: StopKind) {
  return STOPS.find((s) => s.kind === kind)!;
}

/** Lower case, no accents, straight quotes dropped, so "Joe’s Café" matches "joes cafe". */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hasPhrase(text: string, phrase: string): boolean {
  return phrase !== '' && ` ${normalize(text)} `.includes(` ${phrase} `);
}

/** Kinds of stop mentioned, in the order they appear. */
export function findKinds(text: string): StopKind[] {
  const t = normalize(text);
  const found = STOPS
    .map((s) => ({ kind: s.kind, at: t.search(s.re) }))
    .filter((f) => f.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((f) => f.kind);
  if (/\bbreakfast (to|through|till|until) dinner\b/.test(t) && !found.includes('lunch')) {
    found.splice(found.indexOf('breakfast') + 1, 0, 'lunch');
  }
  return found;
}

const CITY_ALIASES: [RegExp, string][] = [
  [/\b(nyc|manhattan|brooklyn)\b/i, 'New York'],
  [/\bL\.?A\b/, 'Los Angeles'],
  [/\b(sf|san fran)\b/i, 'San Francisco'],
];

export function findCity(text: string, cities: string[]): string | undefined {
  return cities.find((c) => hasPhrase(text, normalize(c))) ??
    CITY_ALIASES.find(([re, city]) => re.test(text) && cities.includes(city))?.[1];
}

/** A city, or a neighborhood that only one city in the guide has. */
export function findCityOrArea(text: string, guide: { cities: string[]; venues: VenueOut[] }): string | undefined {
  const city = findCity(text, guide.cities);
  if (city) return city;
  const matches = new Set(
    guide.venues.filter((v) => hasPhrase(text, normalize(v.neighborhood ?? ''))).map((v) => v.city),
  );
  return matches.size === 1 ? [...matches][0] : undefined;
}

/** The place in "… in Paris", when the guide doesn't cover it. Call after findCityOrArea finds nothing. */
export function findUnknownPlace(text: string): string | undefined {
  const named = text.match(/\b(?:in|around)\s+(\p{Lu}[\p{L}'’.-]*(?:\s+\p{Lu}[\p{L}'’.-]*)*)/u)?.[1];
  const last = text.match(/\bin\s+(?!(?:the|a|an|my|one|town|order|general)\b)([\p{L}'’ -]+?)[.!?\s]*$/iu)?.[1];
  const place = named ?? last;
  return place ? titleCase(place) : undefined;
}

/** Capitalizes all-lower-case names and leaves the user's own capitals alone. */
export function titleCase(text: string): string {
  return text === text.toLowerCase() ? text.replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase()) : text;
}

const FILLER = new Set((
  'a an the in of for me my find show recommend top best where is are to good great nice place places near around some ' +
  'any looking i im want need with on at and or plan can could you please spot spots eat eating food restaurant ' +
  'restaurants whats what who has have get us we go search suggest something somewhere cheap affordable budget fancy upscale ' +
  'something else another different more less bit little actually instead stop stops change switch swap make it its ' +
  'nyc sf la manhattan brooklyn breakfast brunch lunch midday dinner supper dine hotel hotels stay lodging room rooms'
).split(' '));

const SAME_AS: Record<string, string> = { bbq: 'barbecue', coffee: 'cafe', veggie: 'vegetarian' };

/** Words worth looking up, once filler, meals and the city are taken out. */
export function searchWords(text: string, city?: string): string[] {
  const cityWords = new Set(city ? normalize(city).split(' ') : []);
  return [...new Set(normalize(text).split(' '))]
    .filter((w) => w.length > 1 && !FILLER.has(w) && !cityWords.has(w))
    .map((w) => SAME_AS[w] ?? w);
}

/** How many of the words this venue matches. */
export function matchCount(venue: VenueOut, words: string[]): number {
  const own = normalize([
    venue.name, venue.neighborhood, venue.hotel_brand, ...(venue.cuisine_tags ?? []), ...(venue.tags ?? []),
  ].filter(Boolean).join(' ')).split(' ');
  return words.filter((w) => own.some((o) =>
    o === w || `${o}s` === w || `${w}s` === o || (w.length >= 4 && o.startsWith(w)))).length;
}

export type Edit =
  /** wanted holds the words after "for", as in "swap lunch for ramen". */
  | { op: 'cheaper' | 'fancier' | 'swap'; kind?: StopKind; wanted?: string[] }
  | { op: 'remove'; kind: StopKind }
  | { op: 'add'; kind: StopKind; place?: 'before' | 'after'; near?: StopKind }
  | { op: 'city'; city: string }
  | { op: 'walkable' }
  | { op: 'wide' };

/** A change to the current itinerary, or undefined when the message is about something else. */
export function parseEdit(text: string, current: { city: string; kinds: StopKind[] }, cities: string[]): Edit | undefined {
  const t = normalize(text);
  const city = findCity(text, cities);
  if (city && city !== current.city) {
    const onlyCity = searchWords(text, city).length === 0 && findKinds(text).length === 0 && t.split(' ').length <= 4;
    return /\b(change|switch|move|instead|make it)\b/.test(t) || onlyCity ? { op: 'city', city } : undefined;
  }

  const added = t.match(/^(?:please |also |can you )*(?:add|include) (a |an |another |some )?(.+)$/);
  if (added) {
    const [, article, rest] = added;
    const kinds = findKinds(rest);
    const def = kinds.length ? stopDef(kinds[0]) : undefined;
    if (!def || rest.search(def.re) !== 0) return undefined;
    const after = rest.replace(def.re, '').trim();
    // "add a coffee stop" changes the plan; "add Coffee Island" names a place to save.
    if (after && !(article && /^(stops?|breaks?|spots?|before|after|between|too|as well)\b/.test(after)) &&
        !/^(stop|break)\b/.test(after) &&
        !(/^(before|after)\b/.test(after) && kinds[1])) return undefined;
    const where = after.match(/\b(before|after)\b/)?.[1] as 'before' | 'after' | undefined;
    return { op: 'add', kind: def.kind, place: where, near: kinds[1] };
  }

  const kind = findKinds(text).find((k) => current.kinds.includes(k));
  if (kind && /\b(remove|drop|skip|without|delete|no)\b/.test(t)) return { op: 'remove', kind };
  if (/\b(cheaper|less expensive|less pricey)\b/.test(t)) return { op: 'cheaper', kind };
  if (/\b(fancier|pricier|nicer|more upscale|splurge)\b/.test(t)) return { op: 'fancier', kind };
  if (/\b(closer|tighter|shorter|walkable|less walking)\b/.test(t)) return { op: 'walkable' };
  if (/\b(wider|further|farther)\b/.test(t)) return { op: 'wide' };
  if (/\b(swap|change|replace|switch|different|another|else)\b/.test(t)) {
    const wanted = searchWords(text.match(/\b(?:for|to|with)\s+(.+)$/i)?.[1] ?? '', current.city);
    return { op: 'swap', kind, wanted: wanted.length ? wanted : undefined };
  }
  return undefined;
}
