import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Session, fmtDate, fmtDur, fmtKm, fmtPace, weekStart } from '../domain/model';
import { useData } from '../store';
import { C, Card, H1, H2, Mut, s } from '../ui';

export const avgPace = (x: { time: number; dist: number }) => (x.dist > 50 ? x.time / (x.dist / 1000) : undefined);
export function workPace(x: Session) {
  const w = x.steps.filter((r) => r.kind === 'run');
  const t = w.reduce((a, r) => a + r.time, 0), d = w.reduce((a, r) => a + r.dist, 0);
  return d > 50 ? t / (d / 1000) : undefined;
}

export function weeks(sessions: Session[], n = 8) {
  const now = weekStart(Date.now());
  return Array.from({ length: n }, (_, i) => {
    const start = now - (n - 1 - i) * 7 * 86400000;
    const list = sessions.filter((x) => weekStart(x.startedAt) === start);
    return { start, km: list.reduce((a, x) => a + x.dist, 0) / 1000, count: list.length };
  });
}

export default function History({ onOpen }: { onOpen: (s: Session) => void }) {
  const { sessions } = useData();
  const w = weeks(sessions);
  const max = Math.max(5, ...w.map((x) => x.km));
  const month = sessions.filter((x) => Date.now() - x.startedAt < 30 * 86400000);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <H1>Historique</H1>
      <Card>
        <H2>Kilomètres par semaine</H2>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 6 }}>
          {w.map((x, i) => (
            <View key={x.start} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <Text style={{ fontSize: 12, color: C.mut, marginBottom: 2 }}>{x.km ? x.km.toFixed(0) : ''}</Text>
              <View style={{ width: '100%', height: `${(x.km / max) * 80}%`, minHeight: x.km ? 4 : 1, backgroundColor: i === w.length - 1 ? C.accent : '#E0A79C', borderRadius: 4 }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
          {w.map((x) => (
            <Text key={x.start} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: C.mut }}>
              {new Date(x.start).getDate()}/{new Date(x.start).getMonth() + 1}
            </Text>
          ))}
        </View>
        <Mut style={{ marginTop: 10 }}>
          30 derniers jours : {month.length} séance{month.length > 1 ? 's' : ''} · {fmtKm(month.reduce((a, x) => a + x.dist, 0))} km · {fmtDur(month.reduce((a, x) => a + x.time, 0))}
        </Mut>
      </Card>

      {!sessions.length ? <Mut>Aucune séance pour l'instant. Lance un programme depuis l'onglet Programmes.</Mut> : null}
      {sessions.map((x) => (
        <Pressable key={x.id} onPress={() => onOpen(x)}>
          <Card>
            <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink }}>{x.programName}</Text>
            <Mut>{fmtDate(x.startedAt)}</Mut>
            <View style={[s.row, { marginTop: 6, gap: 18 }]}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{fmtKm(x.dist)} km</Text>
              <Text style={{ fontSize: 16, color: C.ink }}>{fmtDur(x.time)}</Text>
              <Text style={{ fontSize: 16, color: C.ink }}>{fmtPace(avgPace(x))} /km</Text>
              {workPace(x) ? <Text style={{ fontSize: 16, color: C.accent, fontWeight: '700' }}>blocs {fmtPace(workPace(x))}</Text> : null}
            </View>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
