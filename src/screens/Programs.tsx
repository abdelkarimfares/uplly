import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Block, KINDS, Program, Step, fmtDist, fmtDur, hasDist, paceRange, totalDur } from '../model';
import { useData } from '../store';
import { Btn, C, Card, H1, Mut, s } from '../ui';

const durTxt = (d: number) => (d % 60 === 0 ? `${d / 60} min` : d < 60 ? `${d} s` : fmtDur(d));
const stepTxt = (x: Step) => `${x.meters ? fmtDist(x.meters) : durTxt(x.dur)} ${KINDS[x.kind].label.toLowerCase()} (${paceRange(x)})`;
export const blockTxt = (b: Block) => (b.type === 'step' ? stepTxt(b) : `${b.times} × [${b.steps.map(stepTxt).join(' + ')}]`);

export default function Programs({ onStart, onEdit }: { onStart: (p: Program | null) => void; onEdit: (p: Program | null) => void }) {
  const { programs, sessions } = useData();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <H1>Programmes</H1>
      {programs.map((p) => {
        const last = sessions.find((x) => x.programId === p.id);
        const alt = p.altId ? programs.find((x) => x.id === p.altId) : undefined;
        const isOpen = open === p.id;
        return (
          <Card key={p.id}>
            <Pressable onPress={() => setOpen(isOpen ? null : p.id)}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink, flex: 1 }}>{p.name}</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.mut }}>{hasDist(p) ? '≈ ' : ''}{hasDist(p) ? Math.round(totalDur(p) / 60) : fmtDur(totalDur(p)).replace(/:00$/, '')} min</Text>
              </View>
              {p.goal ? <Mut style={{ marginTop: 2 }}>{p.goal}</Mut> : null}
              <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 10 }}>
                {p.blocks.flatMap((b, i) =>
                  (b.type === 'step' ? [b] : Array.from({ length: b.times }, () => b.steps).flat()).map((x, j) => (
                    <View key={i + '-' + j} style={{ flex: x.dur, backgroundColor: KINDS[x.kind].color, marginRight: 1 }} />
                  )),
                )}
              </View>
              {last ? <Mut style={{ marginTop: 6, fontSize: 13 }}>Dernière fois : {new Date(last.startedAt).toLocaleDateString('fr-FR')}</Mut> : null}
            </Pressable>
            {isOpen ? (
              <View style={{ marginTop: 10 }}>
                {p.blocks.map((b, i) => (
                  <Text key={i} style={{ color: C.ink, fontSize: 15, marginBottom: 4 }}>
                    {i + 1}. {blockTxt(b)}
                  </Text>
                ))}
                {p.after?.length ? (
                  <View style={{ marginTop: 6 }}>
                    <Text style={{ fontWeight: '700', color: C.ink }}>Après la course, sans GPS :</Text>
                    {p.after.map((a, i) => (
                      <Text key={i} style={{ color: C.ink, fontSize: 15 }}>• {a}</Text>
                    ))}
                  </View>
                ) : null}
                {alt ? <Mut style={{ marginTop: 6 }}>Fatigue ou douleur → « {alt.name} »</Mut> : null}
              </View>
            ) : null}
            <View style={[s.row, { marginTop: 12 }]}>
              <Btn title="Démarrer" onPress={() => onStart(p)} style={{ flex: 2 }} />
              <Btn title="Modifier" kind="ghost" onPress={() => onEdit(p)} style={{ flex: 1 }} />
            </View>
            {alt ? <Btn title={`Fatigue / douleur : ${alt.name}`} kind="ghost" small onPress={() => onStart(alt)} style={{ marginTop: 8 }} /> : null}
          </Card>
        );
      })}
      <View style={[s.row, { marginTop: 4 }]}>
        <Btn title="+ Nouveau programme" kind="dark" onPress={() => onEdit(null)} style={{ flex: 1 }} />
        <Btn title="Course libre" kind="ghost" onPress={() => onStart(null)} style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );
}
