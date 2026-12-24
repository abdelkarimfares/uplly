import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { T } from '../theme';

export type Tab = 'home' | 'run' | 'prog';
const TABS: [Tab, string][] = [['home', 'Accueil'], ['run', 'Séance'], ['prog', 'Programmes']];

/** Barre du bas : passe d'un écran principal à l'autre */
export default function TabBar({ tab, onTab, bottom = 0 }: { tab: Tab; onTab: (t: Tab) => void; bottom?: number }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: T.bg, borderTopWidth: 1, borderTopColor: T.line, paddingBottom: bottom }}>
      {TABS.map(([k, label]) => {
        const on = k === tab;
        return (
          <Pressable key={k} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => onTab(k)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 8, opacity: pressed ? 0.6 : 1 })}>
            <Icon k={k} color={on ? T.accent : T.mut} />
            <Text numberOfLines={1} style={{ fontSize: 12, marginTop: 4, color: on ? T.ink : T.mut, fontWeight: on ? '700' : '500' }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Icon({ k, color }: { k: Tab; color: string }) {
  if (k === 'home')
    return (
      <View style={{ width: 24, height: 22, alignItems: 'center' }}>
        <View style={{ width: 0, height: 0, borderLeftWidth: 12, borderRightWidth: 12, borderBottomWidth: 11, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }} />
        <View style={{ width: 16, height: 10, backgroundColor: color, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
      </View>
    );
  if (k === 'prog')
    return (
      <View style={{ height: 22, justifyContent: 'center', gap: 4 }}>
        {[20, 20, 13].map((width, i) => <View key={i} style={{ width, height: 3, borderRadius: 1.5, backgroundColor: color }} />)}
      </View>
    );
  // Chronomètre : bouton, cadran, aiguille
  return (
    <View style={{ width: 20, height: 22, alignItems: 'center' }}>
      <View style={{ width: 8, height: 2.5, borderRadius: 1, backgroundColor: color }} />
      <View style={{ position: 'absolute', bottom: 0, width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: color, alignItems: 'center' }}>
        <View style={{ width: 2.5, height: 5.5, marginTop: 2, borderRadius: 1, backgroundColor: color }} />
      </View>
    </View>
  );
}
