import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { createPortal } from 'react-dom';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { FRAME_PADDING, type MappedVenue, type VenueMapProps } from '../lib/mapPlaces';
import { colors, serif } from '../lib/theme';
import MapPin from './MapPin';

type MapLibre = typeof import('maplibre-gl');

// OpenFreeMap is free, needs no API key and allows commercial use. It requires the
// attribution that the map shows in its corner, so keep that visible.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const WORKER_URL = `${process.env.EXPO_BASE_URL ?? ''}/maplibre-gl-csp-worker.js`;

/** Web map. iOS and Android use VenueMap.tsx instead. */
export default function VenueMap({ venues, frame, onOpen }: VenueMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ lib: MapLibre; map: MapLibreMap } | null>(null);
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
        let styleReady = false;
        map.on('style.load', () => { styleReady = true; setProblem('none'); });
        map.on('error', (e) => {
          console.warn('Map error', e.error);
          if (!styleReady) setProblem('background');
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
    loaded.map.fitBounds(bounds, { padding: FRAME_PADDING, maxZoom: 15, animate: false });
  }, [loaded, frame]);

  return (
    <View style={styles.fill}>
      <div ref={container} style={{ position: 'absolute', inset: 0, zIndex: 0, background: '#EEF2EA' }} />
      {loaded && venues.map((v) => (
        <WebPin key={v.id} venue={v} lib={loaded.lib} map={loaded.map} onOpen={onOpen} />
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

interface WebPinProps {
  venue: MappedVenue;
  lib: MapLibre;
  map: MapLibreMap;
  onOpen: (id: string) => void;
}

function WebPin({ venue, lib, map, onOpen }: WebPinProps) {
  const [marker, setMarker] = useState<Marker | null>(null);
  const [labelSide, setLabelSide] = useState<'left' | 'center' | 'right' | null>(null);
  const { lat, lng } = venue;

  useEffect(() => {
    const m = new lib.Marker({ element: document.createElement('div'), anchor: 'bottom' })
      .setLngLat([lng, lat])
      .addTo(map);
    // The button inside carries the name, so drop the library's generic label.
    m.getElement().removeAttribute('aria-label');
    m.getElement().removeAttribute('role');
    setMarker(m);
    return () => { m.remove(); };
  }, [lib, map, lat, lng]);

  useEffect(() => {
    // Southern pins sit in front, and the one being pointed at comes to the top.
    if (marker) marker.getElement().style.zIndex = String(labelSide ? 20000 : Math.round((90 - lat) * 100));
  }, [marker, labelSide, lat]);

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
      onPress={() => onOpen(venue.id)}
      onHoverIn={showLabel}
      onHoverOut={hideLabel}
      onFocus={showLabel}
      onBlur={hideLabel}
      accessibilityRole="button"
      accessibilityLabel={`${venue.name}, ${venue.entity_type}, score ${Math.round(venue.composite_score ?? 0)}`}
    >
      <MapPin venue={venue} />
      {labelSide && (
        <View
          style={[
            styles.labelRow,
            labelSide === 'left' && { left: 0, alignItems: 'flex-start' },
            labelSide === 'right' && { right: 0, alignItems: 'flex-end' },
            labelSide === 'center' && { left: -128, right: -128, alignItems: 'center' },
          ]}
        >
          <Text style={styles.label} numberOfLines={1}>{venue.name}</Text>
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
