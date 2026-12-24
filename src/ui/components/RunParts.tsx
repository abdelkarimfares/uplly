// Morceaux des écrans de course : chiffres, boutons ronds, état du GPS, tableau des tours
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Lap, fmtDur, fmtKm, fmtPace, pace } from '../../domain';
import { GUTTER, T } from '../theme';

/** Un chiffre et son libellé, centrés. `unit` est plus petit, à droite du chiffre */
export const Stat = ({ value, unit, label, size = 26, divider }: { value: string; unit?: string; label: string; size?: number; divider?: boolean }) => (
  <View accessible accessibilityLabel={`${label} : ${value}${unit ? ` ${unit}` : ''}`} style={{ flex: 1, minWidth: 0, alignItems: 'center', borderLeftWidth: divider ? 1 : 0, borderLeftColor: T.line }}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: size, lineHeight: size + 6, fontWeight: '800', letterSpacing: -0.5, color: T.ink, fontVariant: ['tabular-nums'] }}>
      {value}{unit ? <Text style={{ fontSize: 15, fontWeight: '600', color: T.mut, letterSpacing: 0 }}> {unit}</Text> : null}
    </Text>
    <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 17, color: T.mut, marginTop: 2, textAlign: 'center' }}>{label}</Text>
  </View>
);

/** Précision du GPS, en haut à droite */
export const GpsBadge = ({ accuracy }: { accuracy: number | null }) => (
  <View accessible accessibilityLabel={accuracy == null ? 'GPS : recherche' : `GPS : précision ${Math.round(accuracy)} mètres`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accuracy == null ? T.rail : T.ink }} />
    <Text style={{ fontSize: 15, color: T.mut, fontVariant: ['tabular-nums'] }}>{accuracy == null ? 'GPS…' : `GPS ${Math.round(accuracy)} m`}</Text>
  </View>
);

export type IconName = 'pause' | 'play' | 'stop' | 'lap' | 'skip';

// Icônes plates, dessinées sur 24 × 24
const Icon = ({ name, color }: { name: IconName; color: string }) => (
  <Svg width={34} height={34} viewBox="0 0 24 24">
    {name === 'pause' ? <><Rect x={6} y={5} width={4.2} height={14} rx={1.5} fill={color} /><Rect x={13.8} y={5} width={4.2} height={14} rx={1.5} fill={color} /></> : null}
    {name === 'play' ? <Path d="M8 6.2v11.6c0 .8.9 1.3 1.6.9l9-5.8c.6-.4.6-1.3 0-1.7l-9-5.8C8.9 4.9 8 5.4 8 6.2z" fill={color} /> : null}
    {name === 'stop' ? <Rect x={6} y={6} width={12} height={12} rx={2} fill={color} /> : null}
    {name === 'lap' ? <><Path d="M6 3.5v17" stroke={color} strokeWidth={2.2} strokeLinecap="round" /><Path d="M6 4.5h11.2c.7 0 1.1.8.7 1.4L16 9l1.9 3.1c.4.6 0 1.4-.7 1.4H6z" fill={color} /></> : null}
    {name === 'skip' ? <><Path d="M5 6.4v11.2c0 .8.9 1.3 1.6.8L14 13c.6-.4.6-1.3 0-1.7L6.6 5.6C5.9 5.1 5 5.6 5 6.4z" fill={color} /><Rect x={16} y={5.5} width={3} height={13} rx={1.2} fill={color} /></> : null}
  </Svg>
);

/** Bouton rond et son libellé. `main` : le grand bouton rouge ; `dark` : noir (terminer) */
export const Round = ({ icon, label, main, dark, onPress }: { icon: IconName; label: string; main?: boolean; dark?: boolean; onPress: () => void }) => {
  const size = main ? 84 : 72;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: main ? T.accent : dark ? T.ink : T.band }}>
        <Icon name={icon} color={main || dark ? '#fff' : T.ink} />
      </View>
      <Text style={{ fontSize: 13, fontWeight: '600', color: T.ink }}>{label}</Text>
    </Pressable>
  );
};

/** La rangée des boutons, en bas de l'écran de course */
export const Controls = ({ bottom, children }: { bottom: number; children: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 36, paddingTop: 14, paddingBottom: 12 + bottom, paddingHorizontal: GUTTER, borderTopWidth: 1, borderTopColor: T.line, backgroundColor: T.bg }}>
    {children}
  </View>
);

// Colonnes du tableau des tours
const COLS = [1.1, 1, 1, 1.1];
const Cell = ({ i, children, color = T.ink, bold }: { i: number; children: React.ReactNode; color?: string; bold?: boolean }) => (
  <View style={{ flex: COLS[i], flexDirection: 'row', alignItems: 'center', justifyContent: i ? 'flex-end' : 'flex-start' }}>
    {typeof children === 'string' ? <Text numberOfLines={1} style={{ fontSize: 16, color, fontWeight: bold ? '700' : '400', fontVariant: ['tabular-nums'] }}>{children}</Text> : children}
  </View>
);

export const LapHead = () => (
  <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', paddingBottom: 6 }}>
    {['Tour', 'km', 'Temps', 'Allure'].map((t, i) => <Cell key={t} i={i} color={T.mut}><Text style={{ fontSize: 13, color: T.mut }}>{t}</Text></Cell>)}
  </View>
);

/** Une ligne du tableau : le tour en cours a son temps en rouge, le meilleur une étiquette */
export function LapRow({ n, lap, current, best }: { n: number; lap: Lap; current?: boolean; best?: boolean }) {
  const p = pace(lap);
  const label = `Tour ${n}${current ? ' en cours' : ''}${best ? ', le meilleur' : ''} : ${fmtKm(lap.dist)} kilomètre, ${fmtDur(lap.time)}, allure ${fmtPace(p)}`;
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46, borderTopWidth: 1, borderTopColor: T.line }}>
      <Cell i={0}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}>{n}</Text>
        {current ? <Text numberOfLines={1} style={{ fontSize: 14, color: T.mut, marginLeft: 5 }}>en cours</Text> : null}
        {best ? <View style={{ marginLeft: 6, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: T.ink }}><Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>Meilleur</Text></View> : null}
      </Cell>
      <Cell i={1}>{fmtKm(lap.dist)}</Cell>
      <Cell i={2} color={current ? T.accent : T.ink} bold={current}>{fmtDur(lap.time)}</Cell>
      <Cell i={3}>{fmtPace(p)}</Cell>
    </View>
  );
}
