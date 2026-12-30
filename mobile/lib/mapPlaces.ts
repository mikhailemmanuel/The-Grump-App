import type { VenueOut } from './types';

export type MappedVenue = VenueOut & { lat: number; lng: number };

export interface VenueMapProps {
  /** Pins to draw. */
  venues: MappedVenue[];
  /** Places the camera frames. Kept separate so filtering pins doesn't move the map. */
  frame: MappedVenue[];
  onOpen: (id: string) => void;
}

/** Space the floating controls and legend cover, so framed pins stay clear of them. */
export const FRAME_PADDING = { top: 190, right: 40, bottom: 130, left: 40 };

export function withCoords(venues: VenueOut[]): MappedVenue[] {
  return venues.filter((v): v is MappedVenue => v.lat != null && v.lng != null);
}
