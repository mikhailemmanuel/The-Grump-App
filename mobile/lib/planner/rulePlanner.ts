/**
 * The planner the app ships with: fixed rules over the guide's own places. No model,
 * no network, no keys. See types.ts for the interface a smarter one would implement.
 */
import type { VenueOut } from '../types';
import {
  addStop, buildItinerary, priciestStop, removeStop, swapStop,
} from './itinerary';
import {
  findCity, findCityOrArea, findKinds, findUnknownPlace, matchCount, normalize, parseEdit, searchWords, stopDef,
  titleCase, type Edit,
} from './parse';
import type { Itinerary, Planner, PlannerMessage, PlannerReply, PlannerRequest, StopKind } from './types';

export const ROUTE_READY =
  "All set. I've mapped the route, with estimated walking times. Want to see it on Explore?";
export const CHANGE_PROMPT =
  'Sure, what should change? You can swap a stop (“make dinner cheaper”, “a different lunch”), add one (“add a coffee stop”), remove one (“skip breakfast”) or change the city (“switch to London”).';

const WALKABLE = 'Keep it walkable';
const WIDE = 'Range wider';
const MAX_RESULTS = 5;

const say = (text: string): PlannerMessage => ({ type: 'text', text });

export const rulePlanner: Planner = async (req) => {
  const { text, pending, guide } = req;
  const isAdd = /^\W*(?:please\s+|can you\s+|also\s+)*(?:add|save|remember)\b/i.test(text);
  const latest = latestItinerary(req);
  // A message that starts something new drops whatever question was open.
  const startsOver = isAdd || isFind(text);

  if (pending?.await === 'place-name' && !isAdd) return savePlace(req, text);
  if (pending?.await === 'place-city') {
    return savePlace(req, `${pending.name} in ${findCity(text, guide.cities) ?? text.replace(/^\s*(it'?s\s+)?in\s+/i, '')}`);
  }
  if (pending?.await === 'city' && !startsOver) {
    const city = findCityOrArea(text, guide);
    if (city) return askSpread(pending.kinds, city);
    return askCity(pending.kinds, guide.cities, "I don't have that city in the guide yet. Pick one of these:");
  }
  if (pending?.await === 'spread' && !startsOver) {
    const city = findCityOrArea(text, guide) ?? pending.city;
    if (/\b(wide|wider|range|anywhere|far)\b|\bthe (very )?best\b/i.test(text)) {
      return showItinerary(buildItinerary(pending.kinds, city, 'wide', guide.venues));
    }
    if (/\b(walk|walkable|tight|close|near|nearby|yes|sure|ok|okay)\b/i.test(text)) {
      return showItinerary(buildItinerary(pending.kinds, city, 'walkable', guide.venues));
    }
    if (!isRoute(text)) return askSpread(pending.kinds, city, 'Which would you like?');
  }

  if (latest && !pending) {
    if (!latest.confirmed && /^(looks good|confirm|yes|yep|perfect|great|love it|ok|okay|sounds good)\b/.test(normalize(text))) {
      return { confirm: true, messages: [{ type: 'route-ready', text: ROUTE_READY }] };
    }
    const { itinerary } = latest;
    const edit = parseEdit(text, { city: itinerary.city, kinds: itinerary.stops.map((s) => s.kind) }, guide.cities);
    if (edit) return applyEdit(edit, itinerary, req);
  }

  if (isAdd) return savePlace(req, text.replace(/^\W*(?:please\s+|can you\s+|also\s+)*(?:add|save|remember)\b/i, ''));
  if (isRoute(text)) return startRoute(req);
  return findPlaces(req);
};

function latestItinerary(req: PlannerRequest) {
  for (let i = req.messages.length - 1; i >= 0; i -= 1) {
    const m = req.messages[i];
    if (m.type === 'itinerary') return m;
  }
  return undefined;
}

// ── What is being asked ──────────────────────────────────────────────
function isRoute(text: string): boolean {
  const t = normalize(text);
  const kinds = findKinds(text).length;
  if (kinds >= 2) return true;
  if (/\b(plan|itinerary|crawl|tour|route)\b|\b(a|full|whole|one) day\b|\bday (in|out|trip)\b/.test(t)) return true;
  return kinds === 1 && /\b(walk|stroll|wander|day)\b/.test(t);
}

function isFind(text: string): boolean {
  return !isRoute(text) && /\b(find|show|recommend|best|where|search|suggest|looking)\b/.test(normalize(text)) &&
    !/\bthe (very )?best( ones| spots| places)?$/.test(normalize(text));
}

// ── Planning a day ───────────────────────────────────────────────────
function startRoute(req: PlannerRequest): PlannerReply {
  const found = findKinds(req.text);
  const kinds: StopKind[] = found.length ? found : ['breakfast', 'lunch', 'dinner'];
  const named = findCityOrArea(req.text, req.guide);
  const unknown = named ? undefined : findUnknownPlace(req.text);
  if (unknown) return askCity(kinds, req.guide.cities, `I don't have ${unknown} in the guide yet. Pick one of these:`);
  const city = named ?? req.city;

  const list = kinds.map((k) => stopDef(k).label.toLowerCase()).join(', ');
  const intro = say(`Lovely, ${kinds.length === 1 ? 'one stop' : `${kinds.length} stops`}: ${list}. ${
    city ? 'One quick question' : 'Two quick questions'} and I'll route it.`);
  const next = city ? askSpread(kinds, city) : askCity(kinds, req.guide.cities);
  return { ...next, messages: [intro, ...next.messages] };
}

function askCity(kinds: StopKind[], cities: string[], text = 'Which city are you exploring?'): PlannerReply {
  return { pending: { await: 'city', kinds }, messages: [{ type: 'choices', text, options: cities }] };
}

function askSpread(
  kinds: StopKind[], city: string,
  text = `Keep ${city} tight and walkable, or range wider for the very best spots?`,
): PlannerReply {
  return {
    city,
    pending: { await: 'spread', kinds, city },
    messages: [{ type: 'choices', text, options: [WALKABLE, WIDE] }],
  };
}

function showItinerary(itinerary: Itinerary, intro?: string): PlannerReply {
  return {
    city: itinerary.city,
    messages: [...(intro ? [say(intro)] : []), { type: 'itinerary', itinerary }],
  };
}

function applyEdit(edit: Edit, itinerary: Itinerary, req: PlannerRequest): PlannerReply {
  const { venues } = req.guide;
  const kinds = itinerary.stops.map((s) => s.kind);

  if (edit.op === 'city') return showItinerary(buildItinerary(kinds, edit.city, itinerary.spread, venues));
  if (edit.op === 'walkable' || edit.op === 'wide') {
    return showItinerary(buildItinerary(kinds, itinerary.city, edit.op, venues));
  }
  if (edit.op === 'add') {
    const near = edit.near ? kinds.indexOf(edit.near) : -1;
    const at = near < 0 || !edit.place ? undefined : edit.place === 'after' ? near + 1 : near;
    return showItinerary(addStop(itinerary, edit.kind, venues, at));
  }
  if (edit.op === 'remove') {
    if (kinds.length === 1) return { messages: [say("That's the only stop left. Tell me what to do instead.")] };
    return showItinerary(removeStop(itinerary, kinds.indexOf(edit.kind), venues));
  }

  const text = normalize(req.text);
  const mentions = (v: { name: string }) => ` ${text} `.includes(` ${normalize(v.name)} `);
  let index = edit.kind ? kinds.indexOf(edit.kind) : itinerary.stops.findIndex((s) => s.venueId && mentions(s));
  if (index < 0 && edit.op !== 'swap') index = priciestStop(itinerary, venues);
  if (index < 0) return { messages: [say(CHANGE_PROMPT)] };

  const stop = itinerary.stops[index];
  const label = stop.label.toLowerCase();
  if (!stop.venueId) {
    return { messages: [say(`The guide doesn't rate places for ${label}, so that stop is yours to choose.`)] };
  }
  const { wanted } = edit;
  const current = venues.find((v) => v.id === stop.venueId);
  if (edit.kind && wanted && current && matchCount(current, wanted) === wanted.length) {
    return { messages: [say(`${stop.name} is already your ${label}.`)] };
  }
  const next = swapStop(itinerary, index, edit.op, venues, wanted);
  if (!next) {
    const why = wanted ? `matching “${wanted.join(' ')}”` : edit.op === 'cheaper' ? 'cheaper'
      : edit.op === 'fancier' ? 'pricier' : 'else that fits';
    return { messages: [say(`The guide has nothing ${why} for ${label} in ${itinerary.city}. ${stop.name} stays.`)] };
  }
  return showItinerary(next, `Swapped ${stop.name} for ${next.stops[index].name}.`);
}

// ── Finding places ───────────────────────────────────────────────────
function findPlaces(req: PlannerRequest): PlannerReply {
  const { text, guide } = req;
  const kinds = findKinds(text);
  const typed = findCity(text, guide.cities);
  const words = searchWords(text, typed);
  const t = normalize(text);

  let pool = guide.venues;
  if (kinds.includes('hotel')) pool = pool.filter((v) => v.entity_type === 'hotel');
  else if (kinds.length) pool = pool.filter((v) => v.entity_type === 'restaurant');
  if (/\b(cheap|affordable|budget)\b/.test(t)) pool = pool.filter((v) => (v.price_level ?? 0) > 0 && v.price_level! <= 2);
  if (/\b(fancy|upscale)\b/.test(t)) pool = pool.filter((v) => (v.price_level ?? 0) >= 3);

  const matching = (city?: string) => pool
    .filter((v) => !city || v.city === city)
    .map((v) => ({ v, hits: matchCount(v, words) }))
    .filter((r) => !words.length || r.hits > 0)
    .sort((a, b) => b.hits - a.hits || (b.v.composite_score ?? 0) - (a.v.composite_score ?? 0));

  let city = typed ?? req.city;
  let results = matching(city);
  if (!results.length && !typed) {
    city = undefined;
    results = matching();
  }
  // Partial matches are noise next to a place that matches every word.
  const best = results[0]?.hits ?? 0;
  if (words.length > 1 && best === words.length) results = results.filter((r) => r.hits === best);

  const asked = isFind(text) || kinds.length > 0;
  const unknown = typed || findCityOrArea(text, guide) ? undefined : findUnknownPlace(text);
  if (unknown && words.some((w) => normalize(unknown).split(' ').includes(w))) {
    return { messages: [say(`I don't have ${unknown} in the guide yet. It covers ${guide.cities.join(', ')}. You can still keep a place there: say “add [name] in ${unknown}”.`)] };
  }
  if (!words.length && !typed && !asked) return { messages: [say(HELP)] };

  if (results.length) {
    const shown = results.slice(0, MAX_RESULTS);
    const where = city ? ` in ${city}` : '';
    const elsewhere = !city && req.city ? `Nothing in ${req.city}, but the guide has this elsewhere. ` : '';
    const more = results.length > shown.length && city ? ` Rankings has the rest of ${city}.` : '';
    return {
      city: typed,
      messages: [
        say(elsewhere ? `${elsewhere}Tap any for details or to save it.` : shown.length === 1 ? `Here's the match${where}. Tap it for details or to save it.`
          : `Here are the top matches${where}. Tap any for details or to save it.${more}`),
        { type: 'places', ids: shown.map((r) => r.v.id) },
      ],
    };
  }
  if (!asked && !typed) return { messages: [say(HELP)] };
  // Words like "romantic" aren't in the data, so say so and show the best of that kind instead.
  const topRated = city && kinds.length ? pool.filter((v) => v.city === city)
    .sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0)).slice(0, MAX_RESULTS) : [];
  if (topRated.length) {
    return {
      city: typed,
      messages: [
        say(`Nothing in ${city} is tagged “${words.join(' ')}”, so here are the top-rated places instead.`),
        { type: 'places', ids: topRated.map((v) => v.id) },
      ],
    };
  }
  const looked = words.length ? `“${words.join(' ')}”` : 'that';
  return {
    city: typed,
    messages: [say(`The guide has no match for ${looked}${typed ? ` in ${typed}` : ''}. You can still keep a place: say “add [name] in ${typed ?? '[city]'}” and it goes on your Want to Go list.`)],
  };
}

const HELP =
  'I can plan a day, find a place, or save one you name. Try “coffee, lunch and dinner in London”, “best sushi in New York” or “add Joe\'s Pizza in New York”.';

// ── Saving a place ───────────────────────────────────────────────────
function savePlace(req: PlannerRequest, details: string): PlannerReply {
  const { guide } = req;
  let name = details.replace(/\s+to\s+(my|the)\s+(want to go\s+)?list\b.*$/i, '').trim();
  let city: string | undefined;
  const split = name.match(/^(.*)(?:\s+in\s+|,\s*)([^,]+)$/i);
  if (split && (/\s+in\s+[^,]+$/i.test(name) || findCity(split[2], guide.cities))) {
    name = split[1];
    city = findCity(split[2], guide.cities) ?? titleCase(split[2].replace(/[.!?\s]+$/, '').trim());
  }
  name = titleCase(name.replace(/^[\s“"']+|[\s“”".,!]+$/g, '')).slice(0, 80);
  if (!normalize(name) || /^(a |the )?(place|spot|restaurant|hotel)( i love)?$/i.test(name)) {
    return {
      pending: { await: 'place-name' },
      messages: [say("Happy to. What's it called, and where? For example “Blue Bottle Coffee in San Francisco”.")],
    };
  }

  const rated = guide.venues.filter((v) => normalize(v.name) === normalize(name) && (!city || v.city === city));
  if (rated.length === 1) {
    return {
      city: rated[0].city,
      save: rated,
      messages: [
        say(`${rated[0].name} is already in the guide, so I put that one on your Want to Go list.`),
        { type: 'places', ids: [rated[0].id] },
      ],
    };
  }

  city = city ?? req.city;
  if (!city) {
    return { pending: { await: 'place-city', name }, messages: [say(`Which city is ${name} in?`)] };
  }
  const place: VenueOut = {
    // The same place added twice gets the same id, so it isn't listed twice.
    id: `custom-${normalize(`${name} ${city}`).replace(/ /g, '-')}`,
    entity_type: /\b(hotel|inn|resort|suites?|lodge|hostel)\b/i.test(name) ? 'hotel' : 'restaurant',
    name,
    city,
    tags: ['Your pick'],
    custom: true,
  };
  return {
    city,
    save: [place],
    messages: [
      say(`Added ${name} in ${city} to your Want to Go list. It has no critic score, and it's yours to keep.`),
      { type: 'places', ids: [place.id] },
    ],
  };
}
