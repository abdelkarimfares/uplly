import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
          <Pressable key={k} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => onTab(k)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingTop: 8, paddingBottom: 8, opacity: pressed ? 0.6 : 1 })}>
            <Icon k={k} color={on ? T.accent : T.mut} />
            <Text numberOfLines={1} style={{ fontSize: 12, marginTop: 2, color: on ? T.ink : T.mut, fontWeight: on ? '700' : '500' }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Icônes plates : Material Symbols Rounded, remplies (Google, licence Apache 2.0)
const PATH: Record<Tab, string> = {
  home: 'M160-180v-390q0-14.25 6.38-27 6.37-12.75 17.62-21l260-195q15.68-12 35.84-12Q500-825 516-813l260 195q11.25 8.25 17.63 21 6.37 12.75 6.37 27v390q0 24.75-17.62 42.37Q764.75-120 740-120H590q-12.75 0-21.37-8.63Q560-137.25 560-150v-220q0-12.75-8.62-21.38Q542.75-400 530-400H430q-12.75 0-21.37 8.62Q400-382.75 400-370v220q0 12.75-8.62 21.37Q382.75-120 370-120H220q-24.75 0-42.37-17.63Q160-155.25 160-180Z',
  run: 'M320-258v-450q0-14 9-22t21-8q4 0 8 1t8 3l354 226q7 5 10.5 11t3.5 14q0 8-3.5 14T720-458L366-232q-4 2-8 3t-8 1q-12 0-21-8t-9-22Z',
  prog: 'M180-120q-24.75 0-42.37-17.63Q120-155.25 120-180v-600q0-24.75 17.63-42.38Q155.25-840 180-840h205q5-35 32-57.5t63-22.5q36 0 63 22.5t32 57.5h205q24.75 0 42.38 17.62Q840-804.75 840-780v600q0 24.75-17.62 42.37Q804.75-120 780-120H180Zm130-160h213q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H310q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-170h340q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H310q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm0-170h340q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H310q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5Zm194.5-187.5Q515-818 515-832t-10.5-24.5Q494-867 480-867t-24.5 10.5Q445-846 445-832t10.5 24.5Q466-797 480-797t24.5-10.5Z',
};
// Le triangle est plus petit que les autres dans sa grille : on resserre son cadre
const VIEW: Record<Tab, string> = { home: '0 -960 960 960', run: '100 -860 760 760', prog: '0 -960 960 960' };

const Icon = ({ k, color }: { k: Tab; color: string }) => (
  <Svg width={26} height={26} viewBox={VIEW[k]}><Path d={PATH[k]} fill={color} /></Svg>
);
