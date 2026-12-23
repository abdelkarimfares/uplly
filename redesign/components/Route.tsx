import React, { useState } from 'react';
import { View } from 'react-native';
import { T } from '../theme';

/** Tracé GPS dessiné avec des vues simples : aucune carte ni module natif à ajouter */
export default function Route({ track, height = 150 }: { track: [number, number][]; height?: number }) {
  const [w, setW] = useState(0);
  const pts = project(track, w, height, 22);
  const dot = (p: { x: number; y: number }, fill: string) => (
    <View style={{ position: 'absolute', left: p.x - 6, top: p.y - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: fill, borderWidth: 2, borderColor: '#fff' }} />
  );
  return (
    <View accessible={false} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: 12, backgroundColor: T.route, overflow: 'hidden' }}>
      {pts.slice(1).map((b, i) => {
        const a = pts[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y) + 4; // +4 : les bouts arrondis se recouvrent
        return (
          <View
            key={i}
            style={{
              position: 'absolute', left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - 2, width: len, height: 4, borderRadius: 2,
              backgroundColor: T.accent, transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }],
            }}
          />
        );
      })}
      {pts.length > 1 ? <>{dot(pts[pts.length - 1], T.ink)}{dot(pts[0], T.good)}</> : null}
    </View>
  );
}

function project(track: [number, number][], w: number, h: number, pad: number) {
  if (track.length < 2 || !w) return [];
  const step = Math.max(1, Math.ceil(track.length / 90)); // 90 segments au plus
  const t = track.filter((_, i) => i % step === 0 || i === track.length - 1);
  const k = Math.cos((t[0][0] * Math.PI) / 180);
  const xs = t.map((p) => p[1] * k), ys = t.map((p) => -p[0]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
  const s = Math.min((w - 2 * pad) / (dx || 1e-9), (h - 2 * pad) / (dy || 1e-9));
  return t.map((_, i) => ({ x: (w - dx * s) / 2 + (xs[i] - x0) * s, y: (h - dy * s) / 2 + (ys[i] - y0) * s }));
}
