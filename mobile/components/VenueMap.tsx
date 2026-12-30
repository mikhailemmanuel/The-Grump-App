import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { FRAME_PADDING, type VenueMapProps } from '../lib/mapPlaces';
import MapPin from './MapPin';

/** iOS and Android map. The web build uses VenueMap.web.tsx instead. */
export default function VenueMap({ venues, frame, onOpen }: VenueMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready || frame.length === 0) return;
    map.current?.fitToCoordinates(
      frame.map((v) => ({ latitude: v.lat, longitude: v.lng })),
      { edgePadding: FRAME_PADDING, animated: false },
    );
  }, [ready, frame]);

  return (
    <MapView ref={map} style={StyleSheet.absoluteFill} onMapReady={() => setReady(true)} rotateEnabled={false}>
      {venues.map((v) => (
        <Marker
          key={v.id}
          coordinate={{ latitude: v.lat, longitude: v.lng }}
          anchor={{ x: 0.5, y: 1 }}
          centerOffset={{ x: 0, y: -22 }}
          accessibilityLabel={v.name}
          onPress={() => onOpen(v.id)}
        >
          <MapPin venue={v} />
        </Marker>
      ))}
    </MapView>
  );
}
