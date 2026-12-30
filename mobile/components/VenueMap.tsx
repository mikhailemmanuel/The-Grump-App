import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { framePadding, pinsBeside, type VenueMapProps } from '../lib/mapPlaces';
import { colors } from '../lib/theme';
import MapPin from './MapPin';
import RouteStopPin from './RouteStopPin';

/** iOS and Android map. The web build uses VenueMap.web.tsx instead. */
export default function VenueMap({ venues, frame, route, onOpen }: VenueMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready || frame.length === 0) return;
    map.current?.fitToCoordinates(
      frame.map((v) => ({ latitude: v.lat, longitude: v.lng })),
      { edgePadding: framePadding(route), animated: false },
    );
  }, [ready, frame, route]);

  return (
    <MapView ref={map} style={StyleSheet.absoluteFill} onMapReady={() => setReady(true)} rotateEnabled={false}>
      {pinsBeside(venues, route).map((v) => (
        <Marker
          key={v.id}
          coordinate={{ latitude: v.lat, longitude: v.lng }}
          anchor={{ x: 0.5, y: 1 }}
          centerOffset={{ x: 0, y: -22 }}
          accessibilityLabel={v.name}
          opacity={route ? 0.35 : 1}
          onPress={() => onOpen(v.id)}
        >
          <MapPin venue={v} />
        </Marker>
      ))}
      {route && (
        <Polyline
          coordinates={route.map((s) => ({ latitude: s.lat, longitude: s.lng }))}
          strokeColor={colors.pine}
          strokeWidth={4}
          lineDashPattern={[1, 9]}
          lineCap="round"
        />
      )}
      {route?.map((s, i) => (
        <Marker
          key={`stop-${i}-${s.lat}-${s.lng}`}
          coordinate={{ latitude: s.lat, longitude: s.lng }}
          anchor={{ x: 0.5, y: 0.5 }}
          zIndex={100 + i}
          accessibilityLabel={`Stop ${i + 1}: ${s.name}`}
          onPress={() => s.venueId && onOpen(s.venueId)}
        >
          <RouteStopPin number={i + 1} open={!s.venueId} />
        </Marker>
      ))}
    </MapView>
  );
}
