import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { runStyle } from '../mapStyle';
import { T } from '../../src/ui/theme';

/** Carte d'une course : vraie carte, tracé orange, départ vert, arrivée à damier. Fixe dans le fil. */
export default function RunMap({ track, height = 210 }: { track: [number, number][]; height?: number }) {
  const mapStyle = useMemo(() => runStyle(track), [track]);
  const bounds = useMemo(() => {
    const lat = track.map((p) => p[0]), lon = track.map((p) => p[1]);
    return [Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)] as [number, number, number, number];
  }, [track]);
  const [lat, lon] = track[track.length - 1];

  return (
    <View pointerEvents="none" accessible={false} style={{ height, borderRadius: 12, overflow: 'hidden', backgroundColor: T.band }}>
      <Map mapStyle={mapStyle} style={{ flex: 1 }} logo={false} compass={false} attribution={false} dragPan={false} touchZoom={false} doubleTapZoom={false} touchRotate={false} touchPitch={false}>
        <Camera initialViewState={{ bounds, padding: { top: 28, right: 28, bottom: 28, left: 28 } }} />
        <Marker lngLat={[lon, lat]}><Finish /></Marker>
      </Map>
      {/* Mention obligatoire des sources de la carte */}
      <Text style={{ position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, fontSize: 10, color: T.mut, backgroundColor: 'rgba(255,255,255,0.8)' }}>
        OpenFreeMap © OpenMapTiles, données OpenStreetMap
      </Text>
    </View>
  );
}

const Finish = () => (
  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: T.ink, backgroundColor: T.ink, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' }}>
    {Array.from({ length: 16 }, (_, i) => (
      <View key={i} style={{ width: 4.25, height: 4.25, backgroundColor: (i + (i >> 2)) % 2 ? '#fff' : T.ink }} />
    ))}
  </View>
);
