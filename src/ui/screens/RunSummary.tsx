import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { RecordedSession, bestLap, fmtDur, fmtKm, fmtPace, hour, lapBars, lapsOf, longDate, pace, stepPace, stepTitle } from '../../domain';
import { Close, Footer } from '../components/Form';
import RunMap from '../components/RunMap';
import { Stat } from '../components/RunParts';
import { GUTTER, KIND_COLOR, T } from '../theme';

export type RunSummaryProps = {
  session: RecordedSession; // la course telle qu'elle sera enregistrée
  bottom: number;
  onBack: () => void; // revenir à la course, toujours en pause
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
};

/** Fin de course : le bilan, puis enregistrer ou supprimer */
export default function RunSummary({ session: x, bottom, onBack, onSave, onDelete }: RunSummaryProps) {
  const [busy, setBusy] = useState(false);
  const { laps, auto } = lapsOf(x);
  const best = bestLap(laps);
  const bars = lapBars(laps);
  const info = best >= 0 && !x.steps.length ? `Meilleur tour : le ${best + 1}, à ${fmtPace(pace(laps[best]))}/km` : `${fmtKm(x.dist)} km en ${fmtDur(x.time)}`;
  const run = (f: () => Promise<void>) => async () => {
    setBusy(true);
    try { await f(); } finally { setBusy(false); }
  };
  const remove = () =>
    Alert.alert('Supprimer cette course ?', 'Elle ne sera pas enregistrée. Ce n’est pas réversible.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: run(onDelete) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: GUTTER, paddingTop: 6, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={{ fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>{x.programName}</Text>
            <Text style={{ fontSize: 15, color: T.mut, marginTop: 2 }}>{longDate(x.startedAt)}, {hour(x.startedAt)}</Text>
          </View>
          <Close label="Revenir à la course" onPress={onBack} />
        </View>

        {x.track.length > 1 ? <View style={{ marginTop: 14 }}><RunMap track={x.track} height={170} radius={0} /></View> : null}
        <View style={{ flexDirection: 'row', paddingHorizontal: GUTTER, paddingVertical: 14 }}>
          <Stat value={fmtKm(x.dist)} label="km" size={24} />
          <Stat value={fmtDur(x.time)} label="Temps" size={24} />
          <Stat value={fmtPace(pace(x))} label="Allure /km" size={24} />
        </View>
        <View style={{ height: 8, backgroundColor: T.band }} />

        <View style={{ paddingHorizontal: GUTTER, paddingTop: 18 }}>
          {x.steps.length ? (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '800', color: T.ink, marginBottom: 6 }}>Étapes</Text>
              {x.steps.map((s, i) => (
                <View key={i} accessible style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: T.line }}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: KIND_COLOR[s.kind] }} />
                  <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: '700', color: T.ink }}>{stepTitle(s)}</Text>
                  <Text style={{ fontSize: 16, color: T.ink, fontVariant: ['tabular-nums'] }}>{fmtDur(s.time)}</Text>
                  <Text style={{ width: 64, textAlign: 'right', fontSize: 16, color: T.mut, fontVariant: ['tabular-nums'] }}>{fmtPace(stepPace(s))}</Text>
                </View>
              ))}
            </>
          ) : laps.length ? (
            <>
              <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '800', color: T.ink, marginBottom: 10 }}>{auto ? 'Par kilomètre' : `${laps.length} tours`}</Text>
              <View style={{ flexDirection: 'row', paddingBottom: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={{ flex: 0.6, fontSize: 13, color: T.mut }}>{auto ? 'km' : 'Tour'}</Text>
                {auto ? null : <Text style={{ flex: 0.8, fontSize: 13, color: T.mut, textAlign: 'right' }}>km</Text>}
                <Text style={{ flex: 0.9, fontSize: 13, color: T.mut, textAlign: 'right' }}>Temps</Text>
                <Text style={{ flex: 0.9, fontSize: 13, color: T.mut, textAlign: 'right' }}>Allure</Text>
                <View style={{ flex: 1.3 }} />
              </View>
              {laps.map((l, i) => (
                <View key={i} accessible accessibilityLabel={`${auto ? 'Kilomètre' : 'Tour'} ${i + 1}${i === best ? ', le meilleur' : ''} : ${fmtKm(l.dist)} kilomètre en ${fmtDur(l.time)}, allure ${fmtPace(pace(l))}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 42, borderTopWidth: 1, borderTopColor: T.line }}>
                  <Text style={{ flex: 0.6, fontSize: 16, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}>{i + 1}</Text>
                  {/* Par kilomètre, la distance est toujours 1,00 : inutile de l'afficher */}
                  {auto ? null : <Text style={{ flex: 0.8, fontSize: 16, color: T.ink, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{fmtKm(l.dist)}</Text>}
                  <Text style={{ flex: 0.9, fontSize: 16, color: T.ink, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{fmtDur(l.time)}</Text>
                  <Text style={{ flex: 0.9, fontSize: 16, color: T.ink, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{fmtPace(pace(l))}</Text>
                  {/* Barre plus longue pour un tour plus rapide */}
                  <View style={{ flex: 1.3, alignItems: 'flex-end', paddingLeft: 14 }}>
                    <View style={{ height: 8, borderRadius: 4, width: `${Math.round(bars[i] * 100)}%`, backgroundColor: i === best ? T.accent : T.ink }} />
                  </View>
                </View>
              ))}
            </>
          ) : (
            <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut }}>Pas de tours : la course a duré moins d’un kilomètre et tu n’as pas touché « Tour ».</Text>
          )}
        </View>
      </ScrollView>
      <View>
        <Footer info={info} title="Enregistrer" disabled={busy} bottom={0} onPress={run(onSave)} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingBottom: bottom, opacity: pressed ? 0.5 : 1 })}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: T.mut }}>Supprimer cette course</Text>
        </Pressable>
      </View>
    </View>
  );
}
