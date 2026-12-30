import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { createPortal } from 'react-dom';
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { framePadding, pinsBeside, type VenueMapProps } from '../lib/mapPlaces';
import { colors, serif } from '../lib/theme';
import MapPin from './MapPin';
import RouteStopPin from './RouteStopPin';

type MapLibre = typeof import('maplibre-gl');

// OpenFreeMap is free, needs no API key and allows commercial use. It requires the
// attribution that the map shows in its corner, so keep that visible.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const WORKER_URL = `${process.env.EXPO_BASE_URL ?? ''}/maplibre-gl-csp-worker.js`;

/** Web map. iOS and Android use VenueMap.tsx instead. */
export default function VenueMap({ venues, frame, route, onOpen }: VenueMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ lib: MapLibre; map: MapLibreMap } | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const [problem, setProblem] = useState<'none' | 'background' | 'map'>('none');

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;

    (async () => {
      try {
        // Loaded on demand: it is large, and it can't run while pages are pre-rendered.
        const mod = await import('maplibre-gl/dist/maplibre-gl-csp');
        const lib = mod.default ?? mod;
        if (cancelled || !container.current) return;
        lib.setWorkerUrl(WORKER_URL);
        map = new lib.Map({
          container: container.current,
          style: STYLE_URL,
          center: [0, 20],
          zoom: 1,
          dragRotate: false,
          pitchWithRotate: false,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new lib.NavigationControl({ showCompass: false }), 'bottom-right');
        let streetsLoaded = false;
        map.on('style.load', () => { streetsLoaded = true; setStyleReady(true); setProblem('none'); });
        map.on('error', (e) => {
          console.warn('Map error', e.error);
          if (!streetsLoaded) setProblem('background');
        });
        setLoaded({ lib, map });
      } catch (e) {
        console.warn('Map failed to start', e);
        if (!cancelled) setProblem('map');
      }
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (!loaded || frame.length === 0) return;
    const bounds = new loaded.lib.LngLatBounds();
    for (const v of frame) bounds.extend([v.lng, v.lat]);
    loaded.map.fitBounds(bounds, { padding: framePadding(route), maxZoom: 15, animate: false });
  }, [loaded, frame, route]);

  useEffect(() => {
    // Lines can only be added once the streets are in; the numbered stops show either way.
    if (!loaded || !styleReady) return;
    const line = {
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: (route ?? []).map((s) => [s.lng, s.lat]) },
    };
    const source = loaded.map.getSource<GeoJSONSource>('route');
    if (source) {
      source.setData(line);
      return;
    }
    loaded.map.addSource('route', { type: 'geojson', data: line });
    loaded.map.addLayer({
      id: 'route',
      type: 'line',
      source: 'route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': colors.pine, 'line-width': 5, 'line-dasharray': [0, 2] },
    });
  }, [loaded, styleReady, route]);

  return (
    <View style={styles.fill}>
      <div ref={container} style={{ position: 'absolute', inset: 0, zIndex: 0, background: '#EEF2EA' }} />
      {loaded && pinsBeside(venues, route).map((v) => (
        <WebMarker
          key={v.id}
          lat={v.lat}
          lng={v.lng}
          anchor="bottom"
          name={v.name}
          description={`${v.name}, ${v.entity_type}, score ${Math.round(v.composite_score ?? 0)}`}
          faded={!!route}
          lib={loaded.lib}
          map={loaded.map}
          onPress={() => onOpen(v.id)}
        >
          <MapPin venue={v} />
        </WebMarker>
      ))}
      {loaded && route?.map((s, i) => (
        <WebMarker
          key={`stop-${i}`}
          lat={s.lat}
          lng={s.lng}
          anchor="center"
          name={s.name}
          description={`Stop ${i + 1}: ${s.name}`}
          raised
          lib={loaded.lib}
          map={loaded.map}
          onPress={s.venueId ? () => onOpen(s.venueId!) : undefined}
        >
          <RouteStopPin number={i + 1} open={!s.venueId} />
        </WebMarker>
      ))}
      {problem !== 'none' && (
        <View style={styles.problem} role="status">
          <Text style={styles.problemText}>
            {problem === 'map'
              ? "The map can't run in this browser. Rankings has the same places."
              : "The streets didn't load. Check your connection and reload."}
          </Text>
        </View>
      )}
    </View>
  );
}

interface WebMarkerProps {
  lat: number;
  lng: number;
  anchor: 'bottom' | 'center';
  /** Shown on hover and focus. */
  name: string;
  /** Read out by screen readers. */
  description: string;
  faded?: boolean;
  /** Keeps the marker in front of the ordinary pins. */
  raised?: boolean;
  lib: MapLibre;
  map: MapLibreMap;
  onPress?: () => void;
  children: React.ReactNode;
}

function WebMarker({ lat, lng, anchor, name, description, faded, raised, lib, map, onPress, children }: WebMarkerProps) {
  const [marker, setMarker] = useState<Marker | null>(null);
  const [labelSide, setLabelSide] = useState<'left' | 'center' | 'right' | null>(null);

  useEffect(() => {
    const m = new lib.Marker({ element: document.createElement('div'), anchor })
      .setLngLat([lng, lat])
      .addTo(map);
    // The button inside carries the name, so drop the library's generic label.
    m.getElement().removeAttribute('aria-label');
    m.getElement().removeAttribute('role');
    setMarker(m);
    return () => { m.remove(); };
  }, [lib, map, lat, lng, anchor]);

  useEffect(() => {
    // Southern pins sit in front, and the one being pointed at comes to the top.
    if (marker) marker.getElement().style.zIndex = String(labelSide ? 30000 : (raised ? 20000 : 0) + Math.round((90 - lat) * 100));
  }, [marker, labelSide, lat, raised]);

  if (!marker) return null;

  const showLabel = () => {
    const x = map.project([lng, lat]).x;
    const width = map.getContainer().clientWidth;
    // Open the label away from the nearest edge so it isn't cut off.
    setLabelSide(x < 130 ? 'left' : x > width - 130 ? 'right' : 'center');
  };
  const hideLabel = () => setLabelSide(null);

  return createPortal(
    <Pressable
      onPress={onPress}
      style={faded && !labelSide && { opacity: 0.35 }}
      onHoverIn={showLabel}
      onHoverOut={hideLabel}
      onFocus={showLabel}
      onBlur={hideLabel}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={description}
    >
      {children}
      {labelSide && (
        <View
          style={[
            styles.labelRow,
            anchor === 'center' && { bottom: 32 },
            labelSide === 'left' && { left: 0, alignItems: 'flex-start' },
            labelSide === 'right' && { right: 0, alignItems: 'flex-end' },
            labelSide === 'center' && { left: -128, right: -128, alignItems: 'center' },
          ]}
        >
          <Text style={styles.label} numberOfLines={1}>{name}</Text>
        </View>
      )}
    </Pressable>,
    marker.getElement(),
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  labelRow: { position: 'absolute', bottom: 48, minWidth: 260, pointerEvents: 'none' },
  label: {
    maxWidth: 260, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 9, overflow: 'hidden',
    backgroundColor: colors.ink, color: colors.paper, fontFamily: serif, fontSize: 13, fontWeight: '600',
  },
  problem: {
    position: 'absolute', top: 130, alignSelf: 'center', maxWidth: 320, marginHorizontal: 16,
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
  },
  problemText: { fontSize: 13, color: colors.inkSoft, textAlign: 'center' },
});
