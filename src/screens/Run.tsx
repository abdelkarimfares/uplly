import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Session, fmtDist, fmtDur, fmtKm, fmtPace, verdict } from '../model';
import { finish, getRun, pause, resume, skip, stepInfo, subscribe, tick } from '../tracker';
import { Btn, verdictText } from '../ui';

export default function Run({ onDone }: { onDone: (s: Session | null) => void }) {
  const [, setN] = useState(0);
  const ins = useSafeAreaInsets();
  const lastIdx = useRef(-1);

  useEffect(() => {
    const un = subscribe(() => setN((n) => n + 1));
    const iv = setInterval(() => tick(), 500);
    return () => { un(); clearInterval(iv); };
  }, []);

  const r = getRun();
  useEffect(() => {
    if (r && r.stepIdx !== lastIdx.current) {
      if (lastIdx.current >= 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      lastIdx.current = r.stepIdx;
    }
  });
  if (!r) return null;

  const i = stepInfo(r);
  const free = !r.steps.length;
  const done = !free && r.stepIdx >= r.steps.length;
  const bg = done ? '#1B1816' : free ? '#2F8A7E' : i.color;
  const v = i.s ? verdict(i.pace, i.s) : null;
  const stepAvg = i.stepDist > 30 ? (i.sec - r.stepStartSec) / (i.stepDist / 1000) : undefined;
  const W = { color: '#fff' } as const;

  const end = () =>
    Alert.alert('Terminer la séance ?', undefined, [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => onDone(await finish(false)) },
      { text: 'Enregistrer', onPress: async () => onDone(await finish(true)) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 12, paddingHorizontal: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[W, { fontSize: 15, opacity: 0.9, flex: 1 }]} numberOfLines={1}>{r.programName}</Text>
        <Text style={[W, { fontSize: 15, opacity: 0.9 }]}>
          GPS {r.accuracy == null ? '…' : r.accuracy <= 10 ? '●●●' : r.accuracy <= 20 ? '●●○' : '●○○'}
          {free || done ? '' : `  ·  ${r.stepIdx + 1}/${r.steps.length}`}
        </Text>
      </View>

      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={[W, { fontSize: 30, fontWeight: '800', textAlign: 'center' }]}>
          {r.pausedAt ? 'En pause' : done ? 'Séance terminée' : free ? 'Course libre' : i.s!.label}
          {!done && i.s?.rep ? ` ${i.s.rep}/${i.s.of}` : ''}
        </Text>
        {!free && !done ? <Text style={[W, { fontSize: 19, fontWeight: '600', marginTop: 2 }]}>{i.target}</Text> : null}
        <Text style={[W, { fontSize: 104, fontWeight: '800', fontVariant: ['tabular-nums'], lineHeight: 112 }]}>
          {free || done ? fmtDur(i.sec) : i.leftM == null ? fmtDur(Math.ceil(i.left)) : i.leftM < 1000 ? Math.ceil(i.leftM) : fmtKm(i.leftM)}
        </Text>
        <Text style={[W, { fontSize: 15, opacity: 0.9 }]}>{free || done ? 'temps total' : i.leftM == null ? 'restant sur cette étape' : `${i.leftM < 1000 ? 'mètres' : 'kilomètres'} restants sur cette étape`}</Text>

        <View style={{ marginTop: 22, alignItems: 'center' }}>
          <Text style={[W, { fontSize: 15, opacity: 0.9 }]}>Allure actuelle</Text>
          <Text style={[W, { fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] }]}>{i.paceTxt}</Text>
          {v ? (
            <View style={{ backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 4 }}>
              <Text style={{ color: bg, fontWeight: '800', fontSize: 16 }}>{verdictText(v)}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: 'rgba(0,0,0,.18)', borderRadius: 16, padding: 14, marginBottom: 12 }}>
        {[
          ['Distance', fmtKm(r.dist) + ' km'],
          ['Temps', fmtDur(i.sec)],
          [free || done ? 'Allure moy.' : 'Moy. étape', fmtPace(free || done ? (r.dist > 30 ? i.sec / (r.dist / 1000) : undefined) : stepAvg)],
        ].map(([l, x]) => (
          <View key={l} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[W, { fontSize: 13, opacity: 0.85 }]}>{l}</Text>
            <Text style={[W, { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }]}>{x}</Text>
          </View>
        ))}
      </View>

      {!free && !done ? (
        <Text style={[W, { textAlign: 'center', fontSize: 16, marginBottom: 12 }]}>
          {i.next ? `Ensuite : ${i.next.label}${i.next.rep ? ` ${i.next.rep}/${i.next.of}` : ''} · ${i.next.meters ? fmtDist(i.next.meters) : fmtDur(i.next.dur)}` : 'Dernière étape'}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {!free && !done ? <Btn title="Suiv. ▶" onPress={skip} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,.22)' }} /> : null}
        <Btn
          title={r.pausedAt ? 'Reprendre' : 'Pause'}
          onPress={() => (r.pausedAt ? resume() : pause())}
          color={bg}
          style={{ flex: 1.4, backgroundColor: '#fff' }}
        />
        <Btn title="Terminer" onPress={end} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.35)' }} />
      </View>
    </View>
  );
}

