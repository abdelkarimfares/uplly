import React from 'react';
import { View } from 'react-native';
import { FlatStep, Kind, Program, flatten } from '../../domain';
import { KIND_COLOR, T } from '../theme';

const LEVEL: Record<Kind, number> = { run: 1, stride: 1, wu: 0.5, ez: 0.55, cd: 0.4, rec: 0.3, walk: 0.2 };

type Props = { height?: number; color?: string } & (
  | { program: Program; steps?: undefined; current?: undefined }
  /** Pendant la course : étapes faites estompées, celle en cours entourée */
  | { program?: undefined; steps: FlatStep[]; current: number }
);

/** Le relief d'une séance : largeur = durée (estimée pour une distance), hauteur = intensité */
export default function Profile({ program, steps = flatten(program!), current, height = 36, color }: Props) {
  const gap = steps.length <= 24 ? 2 : steps.length <= 60 ? 1 : 0; // sinon les écarts débordent
  return (
    <View accessible={false} style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap }}>
      {steps.map((x, i) => (
        <View
          key={i}
          style={{
            flex: x.dur, height: height * LEVEL[x.kind], borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: color ?? KIND_COLOR[x.kind],
            opacity: current !== undefined ? (i < current ? 0.35 : 1) : color && LEVEL[x.kind] < 1 ? 0.55 : 1,
            ...(i === current && { borderRadius: 3, borderWidth: 2, borderColor: T.ink }),
          }}
        />
      ))}
    </View>
  );
}
