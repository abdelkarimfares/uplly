import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { LIVE, baseStyle, runStyle } from '../mapStyle';
import { T } from '../theme';

type Props = {
  track: [number, number][];
  height?: number;
  /** Course en cours : la carte suit le coureur, marqué d'un point noir, au lieu de cadrer tout le tracé */
  live?: boolean;
  radius?: number;
};

/** Carte d'une course : vraie carte, tracé orange, départ vert, arrivée à damier. Fixe dans le fil. */
export default function RunMap({ track, height = 210, live, radius = 12 }: Props) {
  const frame = { height, borderRadius: radius, overflow: 'hidden', backgroundColor: T.band } as const;
  if (live) return <LiveMap track={track} frame={frame} />;
  return <DoneMap track={track} frame={frame} />;
}

type Frame = { height: number; borderRadius: number; overflow: 'hidden'; backgroundColor: string };
const NO_TOUCH = { logo: false, compass: false, attribution: false, dragPan: false, touchZoom: false, doubleTapZoom: false, touchRotate: false, touchPitch: false } as const;

function DoneMap({ track, frame }: { track: [number, number][]; frame: Frame }) {
  const mapStyle = useMemo(() => runStyle(track), [track]);
  const bounds = useMemo(() => {
    const lat = track.map((p) => p[0]), lon = track.map((p) => p[1]);
    return [Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)] as [number, number, number, number];
  }, [track]);
  const [lat, lon] = track[track.length - 1];
  return (
    <View pointerEvents="none" accessible={false} style={frame}>
      <Map mapStyle={mapStyle} style={{ flex: 1 }} {...NO_TOUCH}>
        <Camera initialViewState={{ bounds, padding: { top: 28, right: 28, bottom: 28, left: 28 } }} />
        <Marker lngLat={[lon, lat]}><Finish /></Marker>
      </Map>
      <Credit />
    </View>
  );
}

// Le fond ne change pas pendant la course : seul le tracé est mis à jour
function LiveMap({ track, frame }: { track: [number, number][]; frame: Frame }) {
  const mapStyle = useMemo(baseStyle, []);
  // Le tracé de la course s'allonge sur place (même tableau) : on suit son nombre de points.
  // Toujours présent : MapLibre refuse une ligne de moins de deux points, d'où une collection vide au départ.
  const n = track.length;
  const line = useMemo(
    () => n > 1
      ? { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: track.slice(0, n).map(([lat, lon]) => [lon, lat]) } }
      : { type: 'FeatureCollection' as const, features: [] },
    [n, track],
  );
  if (!track.length)
    return (
      <View accessible accessibilityLabel="Carte : recherche de ta position" style={[frame, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontSize: 15, color: T.mut }}>Recherche de ta position…</Text>
      </View>
    );
  const [lat, lon] = track[track.length - 1];
  const [lat0, lon0] = track[0];
  return (
    <View pointerEvents="none" accessible={false} style={frame}>
      <Map mapStyle={mapStyle} style={{ flex: 1 }} {...NO_TOUCH}>
        <Camera center={[lon, lat]} zoom={15.5} duration={600} />
        <GeoJSONSource id="run" data={line}>
          <Layer id="run-edge" type="line" layout={LIVE.round} paint={LIVE.edge} />
          <Layer id="run" type="line" layout={LIVE.round} paint={LIVE.line} />
        </GeoJSONSource>
        <GeoJSONSource id="start" data={{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon0, lat0] } }}>
          <Layer id="start" type="circle" paint={LIVE.start} />
        </GeoJSONSource>
        <Marker lngLat={[lon, lat]}><Here /></Marker>
      </Map>
      <Credit />
    </View>
  );
}

/** Mention obligatoire des sources de la carte */
const Credit = () => (
  <Text style={{ position: 'absolute', right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, fontSize: 10, color: T.mut, backgroundColor: 'rgba(255,255,255,0.8)' }}>
    OpenFreeMap © OpenMapTiles, données OpenStreetMap
  </Text>
);

const Here = () => (
  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(21,23,26,0.14)', alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#fff', backgroundColor: T.ink }} />
  </View>
);

const Finish = () => (
  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: T.ink, backgroundColor: T.ink, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap' }}>
    {Array.from({ length: 16 }, (_, i) => (
      <View key={i} style={{ width: 4.25, height: 4.25, backgroundColor: (i + (i >> 2)) % 2 ? '#fff' : T.ink }} />
    ))}
  </View>
);
