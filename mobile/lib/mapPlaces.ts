import type { PlanStop } from './planner/types';
import type { VenueOut } from './types';

export type MappedVenue = VenueOut & { lat: number; lng: number };

export interface VenueMapProps {
  /** Pins to draw. */
  venues: MappedVenue[];
  /** Places the camera frames. Kept separate so filtering pins doesn't move the map. */
  frame: { lat: number; lng: number }[];
  /** A planned day: numbered stops joined by a dotted line. The other pins fade behind it. */
  route?: PlanStop[];
  onOpen: (id: string) => void;
}

/** Which pins stay on the map: a route's own stops already have numbers. */
export function pinsBeside(venues: MappedVenue[], route?: PlanStop[]): MappedVenue[] {
  return route ? venues.filter((v) => !route.some((s) => s.venueId === v.id)) : venues;
}

/** Space the floating controls, legend and route summary cover, so framed pins stay clear of them. */
export function framePadding(route?: PlanStop[]) {
  return { top: 190, right: 40, bottom: route ? 175 : 130, left: 40 };
}

export function withCoords(venues: VenueOut[]): MappedVenue[] {
  return venues.filter((v): v is MappedVenue => v.lat != null && v.lng != null);
}
