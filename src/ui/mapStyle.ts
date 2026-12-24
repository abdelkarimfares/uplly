// Fond de carte de l'app : données OpenStreetMap servies par OpenFreeMap (gratuit, sans clé), couleurs choisies ici.
import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-react-native';

const M = {
  land: '#F1EFEC', built: '#ECEAE7', sand: '#F4E7B5', grass: '#DCE7C8', park: '#BFDDA3', wood: '#C9DFB3', farm: '#E9EDDB',
  water: '#87B9E4', waterText: '#2F74B5', road: '#FFFFFF', roadEdge: '#D9D6D1', path: '#B8A58E', rail: '#BFBFC4', text: '#4A4E52',
  route: '#F0662B',
};
export const ROUTE_COLOR = M.route;

const SRC = 'osm';
type Filter = unknown[];
type Stops = [number, number][];
const zoom = (s: Stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s.flat()];
const is = (k: string, ...v: string[]): Filter => ['match', ['get', k], v, true, false];

const fill = (id: string, layer: string, color: string, filter?: Filter) =>
  ({ id, type: 'fill', source: SRC, 'source-layer': layer, paint: { 'fill-color': color }, ...(filter && { filter }) });
const line = (id: string, layer: string, color: string, width: Stops, filter?: Filter, dash?: number[]) =>
  ({
    id, type: 'line', source: SRC, 'source-layer': layer, ...(filter && { filter }),
    layout: { 'line-join': 'round', 'line-cap': dash ? 'butt' : 'round' },
    paint: { 'line-color': color, 'line-width': zoom(width), ...(dash && { 'line-dasharray': dash }) },
  });
const name = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];

const BIG = is('class', 'motorway', 'trunk', 'primary');
const MID = is('class', 'secondary', 'tertiary');
const SMALL = is('class', 'minor', 'service');
const wider = (s: Stops, n: number): Stops => s.map(([z, w]) => [z, w + n]);
const W = { big: [[10, 1.5], [14, 6], [17, 18]] as Stops, mid: [[11, 1], [14, 4], [17, 13]] as Stops, small: [[12.5, 0.5], [14, 2], [17, 8]] as Stops };

const base = [
  { id: 'land', type: 'background', paint: { 'background-color': M.land } },
  fill('built', 'landuse', M.built, is('class', 'residential', 'commercial', 'industrial', 'retail')),
  fill('farm', 'landcover', M.farm, is('class', 'farmland')),
  fill('grass', 'landcover', M.grass, is('class', 'grass', 'wetland')),
  fill('wood', 'landcover', M.wood, is('class', 'wood')),
  fill('park', 'park', M.grass),
  fill('green', 'landcover', M.park, is('subclass', 'park', 'golf_course', 'garden', 'recreation_ground')),
  fill('sport', 'landuse', M.grass, is('class', 'pitch', 'track', 'stadium', 'cemetery')),
  fill('sand', 'landcover', M.sand, is('class', 'sand')),
  line('river', 'waterway', M.water, [[10, 1], [14, 2], [17, 6]]),
  fill('water', 'water', M.water),
  line('path', 'transportation', M.path, [[13, 0.5], [16, 1.5]], is('class', 'path', 'track'), [4, 2]),
  line('rail', 'transportation', M.rail, [[11, 1], [16, 3]], is('class', 'rail', 'transit')),
  line('small-edge', 'transportation', M.roadEdge, wider(W.small, 1), SMALL),
  line('mid-edge', 'transportation', M.roadEdge, wider(W.mid, 1.5), MID),
  line('big-edge', 'transportation', M.roadEdge, wider(W.big, 1.5), BIG),
  line('small', 'transportation', M.road, W.small, SMALL),
  line('mid', 'transportation', M.road, W.mid, MID),
  line('big', 'transportation', M.road, W.big, BIG),
];

const text = (id: string, layer: string, color: string, size: number, font: string, extra: object = {}, filter?: Filter) => ({
  id, type: 'symbol', source: SRC, 'source-layer': layer, ...(filter && { filter }),
  layout: { 'text-field': name, 'text-font': [font], 'text-size': size, 'text-max-width': 7, ...extra },
  paint: { 'text-color': color, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4 },
});
// Au-dessus du tracé : seulement les noms utiles pour se repérer
const labels = [
  text('river-name', 'waterway', M.waterText, 13, 'Noto Sans Bold', { 'symbol-placement': 'line' }),
  text('place', 'place', M.text, 12, 'Noto Sans Regular', {}, is('class', 'town', 'village', 'suburb', 'quarter', 'neighbourhood')),
];

const START = { 'circle-radius': 7, 'circle-color': '#8DC03F', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#15171A' };
const glyphs = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

/** Le fond seul : la course en direct y ajoute son tracé, qui change à chaque position */
export const baseStyle = (): StyleSpecification =>
  ({ version: 8, glyphs, sources: { [SRC]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [...base, ...labels] }) as unknown as StyleSpecification;

/** Tracé en direct : bord blanc, trait orange, départ vert (à poser au-dessus du fond) */
export const LIVE = {
  edge: { 'line-color': '#FFFFFF', 'line-width': 8 },
  line: { 'line-color': M.route, 'line-width': 5 },
  round: { 'line-join': 'round', 'line-cap': 'round' },
  start: START,
} as const;

/** Style complet : le fond, puis le tracé (bord blanc, trait orange) et le point de départ vert */
export function runStyle(track: [number, number][]): StyleSpecification {
  const coordinates = track.map(([lat, lon]) => [lon, lat]);
  const feature = (geometry: object) => ({ type: 'geojson', data: { type: 'Feature', properties: {}, geometry } });
  const stroke = (id: string, color: string, width: number) =>
    ({ id, type: 'line', source: 'run', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': color, 'line-width': width } });
  return {
    version: 8,
    glyphs,
    sources: {
      [SRC]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      run: feature({ type: 'LineString', coordinates }),
      start: feature({ type: 'Point', coordinates: coordinates[0] }),
    },
    layers: [
      ...base,
      stroke('run-edge', '#FFFFFF', 8),
      stroke('run', M.route, 5),
      { id: 'start', type: 'circle', source: 'start', paint: START },
      ...labels,
    ] as unknown as LayerSpecification[],
  } as StyleSpecification;
}
