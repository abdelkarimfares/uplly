import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Block, KINDS, Kind, Program, Step, estimate, fmtDur, fmtPace, parseDist, parseDur, parsePace, uid } from '../model';
import { deleteProgram, saveProgram } from '../store';
import { Btn, C, Card, Field, H1, Mut, s } from '../ui';

type ES = { kind: Kind; byDist: boolean; dist: string; dur: string; pmin: string; pmax: string; note: string };
type EB = { type: 'step'; st: ES } | { type: 'repeat'; times: number; steps: ES[] };

const toES = (x: Step): ES => ({ kind: x.kind, byDist: !!x.meters, dist: String(x.meters ?? 400), dur: fmtDur(x.dur), pmin: x.paceMin ? fmtPace(x.paceMin) : '', pmax: x.paceMax ? fmtPace(x.paceMax) : '', note: x.note ?? '' });
const fromES = (e: ES): Step => {
  const a = parsePace(e.pmin), b = parsePace(e.pmax);
  return estimate({ type: 'step', kind: e.kind, meters: e.byDist ? Math.max(20, parseDist(e.dist) || 400) : undefined, dur: Math.max(5, parseDur(e.dur) || 60), paceMin: a && b ? Math.min(a, b) : a ?? b, paceMax: a && b ? Math.max(a, b) : a ?? b, note: e.note.trim() || undefined });
};
const newES = (kind: Kind = 'run'): ES => ({ kind, byDist: false, dist: '400', dur: '5:00', pmin: '', pmax: '', note: '' });

function StepEditor({ v, onChange, onDelete }: { v: ES; onChange: (v: ES) => void; onDelete?: () => void }) {
  const up = (p: Partial<ES>) => onChange({ ...v, ...p });
  return (
    <View style={{ borderLeftWidth: 5, borderLeftColor: KINDS[v.kind].color, paddingLeft: 10, marginBottom: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 8 }}>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <Pressable key={k} onPress={() => up({ kind: k })} style={[s.chip, v.kind === k && { backgroundColor: KINDS[k].color, borderColor: KINDS[k].color }]}>
            <Text style={{ color: v.kind === k ? '#fff' : C.ink, fontWeight: '600' }}>{KINDS[k].label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[s.row, { marginBottom: 8 }]}>
        {([[false, 'Temps'], [true, 'Distance']] as [boolean, string][]).map(([d, l]) => (
          <Pressable key={l} onPress={() => up({ byDist: d })} style={[s.chip, v.byDist === d && { backgroundColor: C.ink, borderColor: C.ink }]}>
            <Text style={{ color: v.byDist === d ? '#fff' : C.ink, fontWeight: '600' }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          {v.byDist ? <Field label="Distance (m)" value={v.dist} onChangeText={(t) => up({ dist: t })} keyboardType="numbers-and-punctuation" /> : <Field label="Durée (min:s)" value={v.dur} onChangeText={(t) => up({ dur: t })} keyboardType="numbers-and-punctuation" />}
        </View>
        <View style={{ flex: 1 }}><Field label="Allure de" value={v.pmin} placeholder="5:45" onChangeText={(t) => up({ pmin: t })} keyboardType="numbers-and-punctuation" /></View>
        <View style={{ flex: 1 }}><Field label="à" value={v.pmax} placeholder="5:55" onChangeText={(t) => up({ pmax: t })} keyboardType="numbers-and-punctuation" /></View>
      </View>
      <View style={[s.row, { alignItems: 'flex-end' }]}>
        <View style={{ flex: 1 }}><Field label="Consigne (si pas d'allure)" value={v.note} placeholder="Trot, allure libre…" onChangeText={(t) => up({ note: t })} /></View>
        {onDelete ? <Btn title="Suppr." kind="danger" small onPress={onDelete} style={{ marginBottom: 12 }} /> : null}
      </View>
    </View>
  );
}

export default function Editor({ program, onClose }: { program: Program | null; onClose: () => void }) {
  const [name, setName] = useState(program?.name ?? '');
  const [goal, setGoal] = useState(program?.goal ?? '');
  const [after, setAfter] = useState((program?.after ?? []).join('\n'));
  const [blocks, setBlocks] = useState<EB[]>(
    program?.blocks.map((b) => (b.type === 'step' ? { type: 'step', st: toES(b) } : { type: 'repeat', times: b.times, steps: b.steps.map(toES) })) ?? [
      { type: 'step', st: { ...newES('wu'), dur: '15:00', pmin: '7:00', pmax: '7:30' } },
    ],
  );

  const setB = (i: number, b: EB) => setBlocks(blocks.map((x, j) => (j === i ? b : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= blocks.length) return;
    const n = [...blocks];
    [n[i], n[j]] = [n[j], n[i]];
    setBlocks(n);
  };

  const save = () => {
    if (!name.trim()) return Alert.alert('Nom manquant', 'Donne un nom au programme.');
    if (!blocks.length) return Alert.alert('Programme vide', 'Ajoute au moins une étape.');
    const out: Block[] = blocks.map((b) => (b.type === 'step' ? fromES(b.st) : { type: 'repeat', times: Math.max(1, b.times), steps: b.steps.map(fromES) }));
    saveProgram({
      id: program?.id ?? uid(), name: name.trim(), goal: goal.trim() || undefined, altId: program?.altId,
      after: after.split('\n').map((x) => x.trim()).filter(Boolean), blocks: out,
    });
    onClose();
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <H1>{program ? 'Modifier' : 'Nouveau programme'}</H1>
      <Field label="Nom" value={name} onChangeText={setName} placeholder="Seuil 3 × 8 min" />
      <Field label="But (facultatif)" value={goal} onChangeText={setGoal} placeholder="Repousser le seuil" />

      {blocks.map((b, i) => (
        <Card key={i}>
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={{ fontWeight: '800', fontSize: 17, color: C.ink }}>{i + 1}. {b.type === 'step' ? 'Étape' : 'Répétition'}</Text>
            <View style={s.row}>
              <Btn title="↑" kind="ghost" small onPress={() => move(i, -1)} />
              <Btn title="↓" kind="ghost" small onPress={() => move(i, 1)} />
              <Btn title="✕" kind="danger" small onPress={() => setBlocks(blocks.filter((_, j) => j !== i))} />
            </View>
          </View>
          {b.type === 'step' ? (
            <StepEditor v={b.st} onChange={(st) => setB(i, { ...b, st })} />
          ) : (
            <View>
              <View style={[s.row, { marginBottom: 10 }]}>
                <Text style={{ color: C.ink, fontSize: 16 }}>Répéter</Text>
                <Btn title="−" kind="ghost" small onPress={() => setB(i, { ...b, times: Math.max(1, b.times - 1) })} />
                <TextInput
                  value={String(b.times)}
                  onChangeText={(t) => setB(i, { ...b, times: Math.max(1, parseInt(t) || 1) })}
                  keyboardType="number-pad"
                  style={[s.input, { width: 60, textAlign: 'center' }]}
                />
                <Btn title="+" kind="ghost" small onPress={() => setB(i, { ...b, times: b.times + 1 })} />
                <Text style={{ color: C.ink, fontSize: 16 }}>fois</Text>
              </View>
              {b.steps.map((x, j) => (
                <StepEditor
                  key={j}
                  v={x}
                  onChange={(v) => setB(i, { ...b, steps: b.steps.map((y, k) => (k === j ? v : y)) })}
                  onDelete={b.steps.length > 1 ? () => setB(i, { ...b, steps: b.steps.filter((_, k) => k !== j) }) : undefined}
                />
              ))}
              <Btn title="+ Étape dans la répétition" kind="ghost" small onPress={() => setB(i, { ...b, steps: [...b.steps, newES('rec')] })} />
            </View>
          )}
        </Card>
      ))}

      <View style={[s.row, { marginBottom: 16 }]}>
        <Btn title="+ Étape" kind="ghost" onPress={() => setBlocks([...blocks, { type: 'step', st: newES('cd') }])} style={{ flex: 1 }} />
        <Btn
          title="+ Répétition"
          kind="ghost"
          onPress={() => setBlocks([...blocks, { type: 'repeat', times: 4, steps: [{ ...newES('run'), dur: '1:00' }, { ...newES('rec'), dur: '1:00', note: 'Trot' }] }])}
          style={{ flex: 1 }}
        />
      </View>

      <Field label="Après la course, sans GPS (une ligne par exercice)" value={after} onChangeText={setAfter} multiline style={{ minHeight: 80, paddingTop: 10 }} />
      <Mut style={{ marginBottom: 16, fontSize: 13 }}>Allures au format 5:45. Laisse vide pour une étape sans allure cible (trot, marche, allure libre).</Mut>

      <Btn title="Enregistrer" onPress={save} />
      <Btn title="Annuler" kind="ghost" onPress={onClose} style={{ marginTop: 10 }} />
      {program ? (
        <Btn
          title="Supprimer le programme"
          kind="danger"
          style={{ marginTop: 10 }}
          onPress={() =>
            Alert.alert('Supprimer ?', `« ${program.name} » sera supprimé. Tes séances passées restent dans l'historique.`, [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Supprimer', style: 'destructive', onPress: () => { deleteProgram(program.id); onClose(); } },
            ])
          }
        />
      ) : null}
    </ScrollView>
  );
}
