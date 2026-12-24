import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { RecordedSession, fmtDur, fmtKm, fmtPace, hour, pace, relDay, workPace } from '../../src/domain';
import { GUTTER, T } from '../../src/ui/theme';
import { Figure } from './Performance';
import RunMap from '../../src/ui/components/RunMap';

/** Une séance terminée, dans le fil de l'accueil */
export default function Activity({ session: x, now, onPress }: { session: RecordedSession; now: number; onPress: () => void }) {
  const wp = workPace(x);
  const day = relDay(x.startedAt, now);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ paddingHorizontal: GUTTER, paddingVertical: 18, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>{x.programName}</Text>
      <Text style={{ fontSize: 14, color: T.mut, marginTop: 1 }}>{day[0].toUpperCase() + day.slice(1)} à {hour(x.startedAt)}</Text>
      <View style={{ flexDirection: 'row', marginTop: 12, marginBottom: 14 }}>
        <Figure label="Distance" value={`${fmtKm(x.dist)} km`} />
        <Figure label="Temps" value={fmtDur(x.time)} />
        <Figure label={wp ? 'Allure des blocs' : 'Allure moyenne'} value={`${fmtPace(wp ?? pace(x))} /km`} />
      </View>
      {x.track.length > 1 ? <RunMap track={x.track} /> : null}
    </Pressable>
  );
}
