import React from 'react';
import { View } from 'react-native';
import { Kind, Program, flatten } from '../../domain';
import { KIND_COLOR } from '../theme';

const LEVEL: Record<Kind, number> = { run: 1, stride: 1, wu: 0.5, ez: 0.55, cd: 0.4, rec: 0.3, walk: 0.2 };

/** Le relief d'une séance : largeur = durée (estimée pour une distance), hauteur = intensité */
export default function Profile({ program, height = 36, color }: { program: Program; height?: number; color?: string }) {
  const steps = flatten(program);
  const gap = steps.length <= 24 ? 2 : steps.length <= 60 ? 1 : 0; // sinon les écarts débordent
  return (
    <View accessible={false} style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap }}>
      {steps.map((x, i) => (
        <View
          key={i}
          style={{ flex: x.dur, height: height * LEVEL[x.kind], borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: color ?? KIND_COLOR[x.kind], opacity: color && LEVEL[x.kind] < 1 ? 0.55 : 1 }}
        />
      ))}
    </View>
  );
}
