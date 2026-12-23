import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { T } from '../../src/ui/theme';

export type Tab = 'home' | 'prog' | 'hist' | 'goals';
const LABEL: Record<Tab, string> = { home: 'Accueil', prog: 'Programmes', hist: 'Historique', goals: 'Objectifs' };

/** Barre du bas. Le bouton central lance une course libre. */
export default function TabBar({ tab, onTab, onRun, bottom = 0 }: { tab: Tab; onTab: (t: Tab) => void; onRun: () => void; bottom?: number }) {
  const item = (k: Tab) => {
    const on = k === tab;
    return (
      <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onTab(k)} style={{ flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 8 }}>
        <Icon k={k} color={on ? T.accent : T.mut} />
        <Text numberOfLines={1} style={{ fontSize: 12, marginTop: 4, color: on ? T.ink : T.mut, fontWeight: on ? '700' : '500' }}>{LABEL[k]}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.bg, borderTopWidth: 1, borderTopColor: T.line, paddingBottom: bottom }}>
      {item('home')}
      {item('prog')}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Démarrer une course libre"
        onPress={onRun}
        style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, marginHorizontal: 4, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
      >
        <View style={{ marginLeft: 4, width: 0, height: 0, borderTopWidth: 9, borderBottomWidth: 9, borderLeftWidth: 15, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#fff' }} />
      </Pressable>
      {item('hist')}
      {item('goals')}
    </View>
  );
}

function Icon({ k, color }: { k: Tab; color: string }) {
  const bar = (width: number, height: number, i: number) => <View key={i} style={{ width, height, borderRadius: 1.5, backgroundColor: color }} />;
  if (k === 'home')
    return (
      <View style={{ width: 24, height: 22, alignItems: 'center' }}>
        <View style={{ width: 0, height: 0, borderLeftWidth: 12, borderRightWidth: 12, borderBottomWidth: 11, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }} />
        <View style={{ width: 16, height: 10, backgroundColor: color, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
      </View>
    );
  if (k === 'prog') return <View style={{ height: 22, justifyContent: 'center', gap: 4 }}>{[20, 20, 13].map((w, i) => bar(w, 3, i))}</View>;
  if (k === 'hist') return <View style={{ height: 22, flexDirection: 'row', alignItems: 'flex-end', gap: 3, paddingBottom: 2 }}>{[9, 18, 13].map((h, i) => bar(5, h, i))}</View>;
  return (
    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}
