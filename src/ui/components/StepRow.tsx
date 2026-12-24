// La séance en ligne verticale : une étape par ligne, reliée à la suivante
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { KINDS, Step, sizeText, stepText, targetText } from '../../domain';
import { KIND_COLOR, T } from '../theme';

const MARK = 24; // hauteur des repères posés sur la ligne

/** Une ligne de la séance : le repère sur le trait, puis le contenu */
export function Rail({ mark, first, last, dashed, minHeight = 62, children }: { mark?: React.ReactNode; first?: boolean; last?: boolean; dashed?: boolean; minHeight?: number; children: React.ReactNode }) {
  const gap = mark ? MARK / 2 + 1 : 0; // le trait s'arrête avant le repère
  const half = (on: boolean) => (
    <View style={{ flex: 1, width: 2, overflow: 'hidden', backgroundColor: on && !dashed ? T.rail : 'transparent' }}>
      {on && dashed ? Array.from({ length: 6 }, (_, i) => <View key={i} style={{ height: 4, marginBottom: 4, flexShrink: 0, backgroundColor: T.rail }} />) : null}
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight }}>
      <View style={{ width: MARK, alignSelf: 'stretch', alignItems: 'center', marginRight: 12 }}>
        {half(!first)}
        <View style={{ height: gap * 2, justifyContent: 'center' }}>{mark}</View>
        {half(!last)}
      </View>
      {children}
    </View>
  );
}

/** Une étape : toucher la ligne pour la régler */
export default function StepRow({ step: x, first, onPress }: { step: Step; first?: boolean; onPress: () => void }) {
  const t = targetText(x);
  const target = t.toLowerCase() === KINDS[x.kind].label.toLowerCase() ? '' : t; // « Marche » une seule fois
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${KINDS[x.kind].label}, ${stepText(x)}`} accessibilityHint="Modifier l’étape" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Rail first={first} mark={<View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: KIND_COLOR[x.kind] }} />}>
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '700', color: T.ink }}>{KINDS[x.kind].label}</Text>
          {target ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut, fontVariant: ['tabular-nums'] }}>{target[0].toUpperCase() + target.slice(1)}</Text> : null}
        </View>
        <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'], paddingLeft: 10 }}>{sizeText(x)}</Text>
        <Text style={{ fontSize: 22, lineHeight: 24, color: T.mut, paddingLeft: 8 }}>›</Text>
      </Rail>
    </Pressable>
  );
}

export const Tools = ({ onUp, onDown, onDelete }: { onUp?: () => void; onDown?: () => void; onDelete?: () => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
    {onUp ? <Act title="Monter" onPress={onUp} /> : null}
    {onDown ? <Act title="Descendre" onPress={onDown} /> : null}
    {onDelete ? <View style={{ marginLeft: 'auto' }}><Act title="Supprimer" color={T.accent} onPress={onDelete} /></View> : null}
  </View>
);

export const Act = ({ title, onPress, color = T.ink }: { title: string; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
    <Text style={{ fontSize: 15, fontWeight: '700', color }}>{title}</Text>
  </Pressable>
);
