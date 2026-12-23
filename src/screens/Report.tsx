import React from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { KINDS, Session, StepResult, fmtDate, fmtDur, fmtKm, fmtPace, stepPace, verdict } from '../domain/model';
import { deleteSession, useData } from '../store';
import { Btn, C, Card, H1, H2, Mut, Stat, attempt, s, verdictColor, verdictText } from '../ui';
import { avgPace, workPace } from './History';

const delta = (a?: number, b?: number) => {
  if (!a || !b) return '';
  const d = Math.round(a - b);
  return d === 0 ? '=' : `${d < 0 ? '−' : '+'}${Math.abs(d)} s`;
};

function StepRow({ r, prev }: { r: StepResult; prev?: StepResult }) {
  const p = stepPace(r);
  const v = verdict(p, r);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line, gap: 10 }}>
      <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: KINDS[r.kind].color }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: C.ink }}>{r.label}{r.rep ? ` ${r.rep}/${r.of}` : ''}</Text>
        <Text style={{ color: C.mut, fontSize: 13 }}>
          {fmtDur(r.time)} · {fmtKm(r.dist)} km{r.paceMin ? ` · cible ${fmtPace(r.paceMin)}–${fmtPace(r.paceMax)}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: v ? verdictColor(v) : C.ink, fontVariant: ['tabular-nums'] }}>{fmtPace(p)}</Text>
        {prev ? <Text style={{ fontSize: 12, color: C.mut }}>vs {fmtPace(stepPace(prev))} ({delta(p, stepPace(prev))})</Text> : v ? <Text style={{ fontSize: 12, color: verdictColor(v) }}>{verdictText(v)}</Text> : null}
      </View>
    </View>
  );
}

export default function Report({ session: x, onClose }: { session: Session; onClose: () => void }) {
  const { sessions } = useData();
  const same = x.programId ? sessions.filter((y) => y.programId === x.programId).sort((a, b) => a.startedAt - b.startedAt) : [];
  const prev = [...same].reverse().find((y) => y.startedAt < x.startedAt);
  const targeted = x.steps.filter((r) => r.paceMin && r.paceMax && r.dist > 50);
  const inTarget = targeted.filter((r) => verdict(stepPace(r), r) === 'in').length;
  const wp = workPace(x);
  const maxSplit = Math.max(...x.kmSplits, 1), minSplit = Math.min(...x.kmSplits, maxSplit);
  const trend = same.slice(-8).map((y) => ({ id: y.id, d: new Date(y.startedAt), p: workPace(y) ?? avgPace(y) }));
  const tMax = Math.max(...trend.map((t) => t.p ?? 0), 1), tMin = Math.min(...trend.map((t) => t.p ?? tMax));

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Btn title="‹ Retour" kind="ghost" small onPress={onClose} style={{ alignSelf: 'flex-start', marginBottom: 10 }} />
      <H1>{x.programName}</H1>
      <Mut style={{ marginTop: -8, marginBottom: 12 }}>{fmtDate(x.startedAt)}</Mut>

      <Card>
        <View style={s.row}>
          <Stat label="Distance" value={`${fmtKm(x.dist)} km`} sub={prev ? `vs ${fmtKm(prev.dist)}` : undefined} />
          <Stat label="Temps" value={fmtDur(x.time)} />
          <Stat label="Allure moy." value={fmtPace(avgPace(x))} sub={prev ? `vs ${fmtPace(avgPace(prev))}` : undefined} />
        </View>
        {wp || targeted.length ? (
          <View style={[s.row, { marginTop: 14 }]}>
            {wp ? <Stat label="Allure des blocs" value={fmtPace(wp)} sub={prev ? `${delta(wp, workPace(prev))} vs dernière fois` : undefined} /> : null}
            {targeted.length ? <Stat label="Étapes dans la cible" value={`${inTarget}/${targeted.length}`} sub={`${Math.round((inTarget / targeted.length) * 100)} %`} /> : null}
          </View>
        ) : null}
      </Card>

      {x.steps.length ? (
        <Card>
          <H2>Détail par étape</H2>
          {prev ? <Mut style={{ marginBottom: 6, fontSize: 13 }}>Comparé à ta séance du {new Date(prev.startedAt).toLocaleDateString('fr-FR')}</Mut> : null}
          {x.steps.map((r, i) => (
            <StepRow key={i} r={r} prev={prev?.steps[i]?.label === r.label ? prev.steps[i] : undefined} />
          ))}
        </Card>
      ) : null}

      {x.kmSplits.length ? (
        <Card>
          <H2>Allure par kilomètre</H2>
          {x.kmSplits.map((t, i) => (
            <View key={i} style={[s.row, { marginBottom: 6 }]}>
              <Text style={{ width: 52, color: C.mut }}>{i + 1 === x.kmSplits.length && x.dist % 1000 > 200 ? `${i + 1}*` : `km ${i + 1}`}</Text>
              <View style={{ flex: 1, height: 22, backgroundColor: '#F0EAE2', borderRadius: 6, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${35 + (65 * (t - minSplit + 1)) / (maxSplit - minSplit + 1)}%`,
                    height: '100%',
                    backgroundColor: t === minSplit ? C.accent : '#E0A79C',
                  }}
                />
              </View>
              <Text style={{ width: 48, textAlign: 'right', fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] }}>{fmtPace(t)}</Text>
            </View>
          ))}
          <Mut style={{ fontSize: 12 }}>Barre courte = plus rapide. * km partiel ramené au km.</Mut>
        </Card>
      ) : null}

      {trend.length > 1 ? (
        <Card>
          <H2>Progression sur ce programme</H2>
          <Mut style={{ marginBottom: 8, fontSize: 13 }}>{wp ? 'Allure moyenne des blocs « Course »' : 'Allure moyenne'} · plus haut = plus rapide</Mut>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
            {trend.map((t) => (
              <View key={t.id} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <Text style={{ fontSize: 11, color: C.ink, fontWeight: '700' }}>{fmtPace(t.p)}</Text>
                <View
                  style={{
                    width: '100%',
                    height: t.p ? `${30 + (60 * (tMax - t.p + 1)) / (tMax - tMin + 1)}%` : 2,
                    backgroundColor: t.id === x.id ? C.accent : '#E0A79C',
                    borderRadius: 4,
                  }}
                />
                <Text style={{ fontSize: 11, color: C.mut }}>{t.d.getDate()}/{t.d.getMonth() + 1}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Btn
        title="Supprimer cette séance"
        kind="danger"
        onPress={() =>
          Alert.alert('Supprimer la séance ?', 'Elle sera retirée de l’historique. Impossible d’annuler.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: () => attempt(deleteSession(x.id), onClose) },
          ])
        }
      />
    </ScrollView>
  );
}
