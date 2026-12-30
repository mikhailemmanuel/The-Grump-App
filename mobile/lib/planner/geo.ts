export interface Point { lat: number; lng: number }

export interface Leg {
  meters: number;
  /** Walking minutes. Missing when it is too far to suggest walking. */
  minutes?: number;
}

// Streets are never straight, so stretch the direct line, then walk it at 4.8 km/h.
const DETOUR = 1.3;
const METERS_PER_MINUTE = 80;
const LONGEST_WALK_MINUTES = 45;

/** Straight-line distance in meters. */
export function distance(a: Point, b: Point): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Estimated trip between each pair of neighbouring stops. */
export function routeLegs(stops: Point[]): Leg[] {
  return stops.slice(1).map((stop, i) => {
    const meters = distance(stops[i], stop) * DETOUR;
    const minutes = Math.max(1, Math.round(meters / METERS_PER_MINUTE));
    return minutes <= LONGEST_WALK_MINUTES ? { meters, minutes } : { meters };
  });
}

export function formatDistance(meters: number): string {
  return meters >= 950 ? `${(meters / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(meters / 10) * 10)} m`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

/** For example "4 stops · ~35 min walk (2.8 km) · 1 ride". */
export function routeSummary(stops: Point[]): string {
  const legs = routeLegs(stops);
  const walks = legs.filter((l) => l.minutes != null);
  const rides = legs.length - walks.length;
  const parts = [`${stops.length} stop${stops.length === 1 ? '' : 's'}`];
  if (walks.length) {
    const minutes = walks.reduce((sum, l) => sum + (l.minutes ?? 0), 0);
    parts.push(`~${formatMinutes(minutes)} walk (${formatDistance(walks.reduce((sum, l) => sum + l.meters, 0))})`);
  }
  if (rides) parts.push(`${rides} ride${rides === 1 ? '' : 's'}`);
  return parts.join(' · ');
}
