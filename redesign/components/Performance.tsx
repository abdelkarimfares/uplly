import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Goals, Session, fmtPace } from '../../src/model';
import { bestThreshold, dayMonth, deltaSamePoint, hm, km1, lastWeeks, pace } from '../lib';
import { GUTTER, T } from '../theme';

const PLOT = 96;

/** Résumé de la semaine. Toucher une barre affiche les chiffres de cette semaine-là. */
export default function Performance({ now, sessions, goals }: { now: number; sessions: Session[]; goals: Goals }) {
  const weeks = lastWeeks(sessions, now);
  const last = weeks.length - 1;
  const [sel, setSel] = useState(last);
  const narrow = useWindowDimensions().width < 360; // une date sur deux
  const w = weeks[sel];
  const goalM = (goals.weeklyKm ?? 0) * 1000;
  const max = Math.max(goalM * 1.15, ...weeks.map((x) => x.dist), 5000);
  const d = deltaSamePoint(sessions, now);
  const best = bestThreshold(sessions, now);
  const gap = best && goals.thresholdPace ? Math.round(best - goals.thresholdPace) : undefined;

  const note = !sessions.length
    ? 'Le résumé se remplit dès ta première course.'
    : sel !== last
    ? goalM ? (w.dist >= goalM ? 'Objectif atteint' : `${km1(goalM - w.dist)} km sous l’objectif`) : ''
    : Math.abs(d) < 50 ? 'Autant que la semaine dernière au même moment' : `${km1(Math.abs(d))} km de ${d > 0 ? 'plus' : 'moins'} que la semaine dernière au même moment`;

  return (
    <View style={{ paddingHorizontal: GUTTER, paddingVertical: 22 }}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>{sel === last ? 'Cette semaine' : `Semaine du ${dayMonth(w.start)}`}</Text>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 6 }}>
        <Text style={{ fontSize: 54, lineHeight: 60, fontWeight: '800', letterSpacing: -2, color: T.ink }}>{km1(w.dist)}</Text>
        <Text style={{ fontSize: 18, color: T.mut, marginLeft: 6 }}>{goalM ? `sur ${km1(goalM).replace(',0', '')} km` : 'km'}</Text>
      </View>
      {note ? <Text style={{ fontSize: 15, color: T.mut }}>{note}</Text> : null}

      <View style={{ flexDirection: 'row', marginTop: 16 }}>
        <Figure label="Séances" value={goals.weeklySessions ? `${w.count} sur ${goals.weeklySessions}` : String(w.count)} />
        <Figure label="Temps" value={hm(w.time)} />
        <Figure label="Allure moyenne" value={w.dist ? `${fmtPace(pace(w))} /km` : '–'} />
      </View>

      {sessions.length ? (<>
      <Text style={{ fontSize: 14, color: T.mut, marginTop: 22, marginBottom: 6 }}>Kilomètres sur 8 semaines</Text>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row' }}>
            {weeks.map((x, i) => (
              <Pressable
                key={x.start}
                accessibilityRole="button"
                accessibilityState={{ selected: i === sel }}
                accessibilityLabel={`Semaine du ${dayMonth(x.start)}, ${km1(x.dist)} kilomètres, ${x.count} séances`}
                onPress={() => setSel(i)}
                style={{ flex: 1, alignItems: 'center' }}
              >
                <View style={{ height: PLOT, justifyContent: 'flex-end' }}>
                  <View style={{ width: 22, height: Math.max(x.dist ? 4 : 0, (x.dist / max) * PLOT), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: i === sel ? T.accent : T.accentSoft }} />
                </View>
                <View style={{ height: 1, alignSelf: 'stretch', backgroundColor: T.line }} />
                <Text style={{ fontSize: 12, marginTop: 6, color: i === sel ? T.ink : T.mut, fontWeight: i === sel ? '700' : '400' }}>
                  {narrow && (last - i) % 2 ? ' ' : `${new Date(x.start).getDate()}/${new Date(x.start).getMonth() + 1}`}
                </Text>
              </Pressable>
            ))}
          </View>
          {goalM ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: PLOT - (goalM / max) * PLOT, flexDirection: 'row', overflow: 'hidden', gap: 4 }}>
              {Array.from({ length: 60 }, (_, i) => <View key={i} style={{ width: 6, height: 1.5, flexShrink: 0, backgroundColor: T.mut }} />)}
            </View>
          ) : null}
        </View>
        {goalM ? (
          <View style={{ width: 54, paddingLeft: 8, marginTop: PLOT - (goalM / max) * PLOT - 8 }}>
            <Text style={{ fontSize: 12, lineHeight: 16, color: T.mut }}>Objectif{'\n'}{goals.weeklyKm} km</Text>
          </View>
        ) : null}
      </View>
      </>) : null}

      {goals.thresholdPace ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: T.line }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>Allure seuil</Text>
            <Text style={{ fontSize: 14, color: T.mut }}>
              {gap === undefined ? 'Fais une séance avec des blocs de 5 min ou plus' : gap <= 0 ? `Objectif ${fmtPace(goals.thresholdPace)} atteint` : `Encore ${gap} s à gagner pour ${fmtPace(goals.thresholdPace)}`}
            </Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>
            {fmtPace(best)}<Text style={{ fontSize: 14, fontWeight: '400', color: T.mut }}> /km</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export const Figure = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flex: 1 }}>
    <Text style={{ fontSize: 13, color: T.mut }}>{label}</Text>
    <Text style={{ fontSize: 18, fontWeight: '700', color: T.ink, marginTop: 1, fontVariant: ['tabular-nums'] }}>{value}</Text>
  </View>
);
