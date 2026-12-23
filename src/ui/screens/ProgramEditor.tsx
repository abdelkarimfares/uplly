import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Block, LapError, Program, Step, cleanProgram, durText, fromText, hasDist, hm, sameProgram, toText, totalDur, uid } from '../../domain';
import { Choices, Input, Title } from '../components/Form';
import Profile from '../components/Profile';
import StepRow, { Act, Tools } from '../components/StepRow';
import { GUTTER, T } from '../theme';

export type ProgramEditorProps = {
  program?: Program; // à modifier, sinon création
  bottom?: number;
  onSave: (p: Program) => void;
  onDelete?: (p: Program) => void;
  onClose: () => void;
};

const MODEL = '1. Échauffement : 15 min, 7:00–7:30/km\n2. Répéter 3 fois :\n   • Course : 8 min, 5:45–5:55/km\n   • Récupération : 2 min, trot\n3. Retour au calme : 10 min, allure libre';
const step = (kind: Step['kind'], dur: number, note?: string): Step => ({ type: 'step', kind, dur, note });

function swap<X>(l: X[], i: number, j: number) {
  const n = [...l];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}
const put = <X,>(l: X[], i: number, x: X) => l.map((y, k) => (k === i ? x : y));
const drop = <X,>(l: X[], i: number) => l.filter((_, k) => k !== i);

/** Créer ou modifier un programme : étapes à régler au doigt, ou séance écrite en texte */
export default function ProgramEditor({ program, bottom = 0, onSave, onDelete, onClose }: ProgramEditorProps) {
  const [id] = useState(() => program?.id ?? uid()); // fixe : enregistrer deux fois ne crée pas de double
  const [name, setName] = useState(program?.name ?? '');
  const [goal, setGoal] = useState(program?.goal ?? '');
  const [after, setAfter] = useState((program?.after ?? []).join('\n'));
  const [blocks, setBlocks] = useState<Block[]>(() => program?.blocks ?? fromText(MODEL).blocks);
  const [open, setOpen] = useState(''); // « 1 » ou « 1.0 » dans une répétition
  const [mode, setMode] = useState<'steps' | 'text'>('steps');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<LapError[]>([]);

  const toggle = (k: string) => setOpen(open === k ? '' : k);
  const write = (t: string) => {
    const r = fromText(t);
    setText(t);
    setErrors(r.errors);
    setBlocks(r.blocks);
  };
  const change = (m: 'steps' | 'text') => {
    if (m === mode || errors.length) return; // on garde le texte tant qu'il reste une ligne à corriger
    if (m === 'text') setText(toText(blocks));
    setOpen('');
    setMode(m);
  };
  const add = (b: Block) => {
    setBlocks([...blocks, b]);
    setOpen(b.type === 'step' ? String(blocks.length) : `${blocks.length}.0`);
  };

  const current: Program = { ...program, id, name, goal, after: after.split('\n'), blocks };
  const [initial] = useState(current);
  const draft = cleanProgram(current);
  const missing = errors.length ? 'Corrige les lignes signalées' : !blocks.length ? 'Ajoute au moins une étape' : blocks.some((b) => b.type === 'repeat' && !b.steps.length) ? 'Ajoute une étape à répéter' : !draft.name ? 'Donne un nom au programme' : '';

  const leave = () => {
    if (!errors.length && sameProgram(current, initial)) return onClose();
    Alert.alert('Quitter sans enregistrer ?', program ? 'Tes modifications seront perdues.' : 'Ce programme sera perdu.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: onClose },
    ]);
  };
  const remove = (p: Program) =>
    Alert.alert(`Supprimer « ${p.name} » ?`, 'Tes séances passées restent dans ton historique.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => onDelete?.(p) },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}>
        <View style={{ alignSelf: 'flex-start' }}><Act title="Annuler" color={T.accent} onPress={leave} /></View>
        <Text style={{ fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>{program ? 'Modifier le programme' : 'Nouveau programme'}</Text>
        <Input label="Nom" value={name} onChangeText={setName} placeholder="Seuil 3 × 8 min" />
        <Input label="But (facultatif)" value={goal} onChangeText={setGoal} placeholder="Tenir plus vite plus longtemps" />

        <Title>Séance</Title>
        <Choices items={[['steps', 'Étapes'], ['text', 'Texte']]} value={mode} onChange={change} />
        {blocks.length ? <View style={{ marginTop: 18, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: T.line }}><Profile program={draft} height={64} /></View> : null}

        {mode === 'text' ? (
          <View>
            <Input label="Une étape par ligne. Mets • devant celles à répéter." value={text} onChangeText={write} multiline autoCorrect={false} placeholder={MODEL} style={{ minHeight: 190, lineHeight: 24 }} />
            {errors.map((e, i) => (
              <View key={i} accessibilityRole="alert" style={{ marginTop: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: T.accent }}>{e.line}</Text>
                <Text style={{ fontSize: 14, lineHeight: 20, color: T.ink }}>{e.message}</Text>
              </View>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Act title="Insérer • " color={T.accent} onPress={() => write(`${text.replace(/\s+$/, '')}\n   • `)} />
              <Act title="Remettre l’exemple" color={T.accent} onPress={() => write(MODEL)} />
            </View>
          </View>
        ) : (
          <View>
            {blocks.map((b, i) => {
              const tools = {
                onUp: i ? () => { setBlocks(swap(blocks, i, i - 1)); setOpen(open.replace(/^\d+/, String(i - 1))); } : undefined,
                onDown: i < blocks.length - 1 ? () => { setBlocks(swap(blocks, i, i + 1)); setOpen(open.replace(/^\d+/, String(i + 1))); } : undefined,
                onDelete: () => { setBlocks(drop(blocks, i)); setOpen(''); },
              };
              if (b.type === 'step') return <Panel key={i} on={open === String(i)}><StepRow step={b} mark={`${i + 1}.`} open={open === String(i)} onToggle={() => toggle(String(i))} onChange={(x) => setBlocks(put(blocks, i, x))} {...tools} /></Panel>;
              const set = (p: Partial<typeof b>) => setBlocks(put(blocks, i, { ...b, ...p }));
              return (
                <View key={i} style={{ marginVertical: 6, borderRadius: 16, backgroundColor: T.band, paddingVertical: 6, paddingHorizontal: 12, marginHorizontal: -12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }}>
                    <Text style={{ width: 24, fontSize: 16, fontWeight: '700', color: T.mut }}>{i + 1}.</Text>
                    <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: 18, fontWeight: '800', color: T.ink }}>Répéter {b.times} fois</Text>
                    <Times sign="−" label="Une répétition de moins" disabled={b.times <= 1} onPress={() => set({ times: b.times - 1 })} />
                    <Times sign="+" label="Une répétition de plus" disabled={b.times >= 99} onPress={() => set({ times: b.times + 1 })} />
                  </View>
                  <View style={{ paddingLeft: 24 }}>
                    {b.steps.map((x, j) => {
                      const k = `${i}.${j}`;
                      return (
                        <StepRow
                          key={j} step={x} mark="•" open={open === k} onToggle={() => toggle(k)}
                          onChange={(y) => set({ steps: put(b.steps, j, y) })}
                          onUp={j ? () => { set({ steps: swap(b.steps, j, j - 1) }); setOpen(`${i}.${j - 1}`); } : undefined}
                          onDown={j < b.steps.length - 1 ? () => { set({ steps: swap(b.steps, j, j + 1) }); setOpen(`${i}.${j + 1}`); } : undefined}
                          onDelete={b.steps.length > 1 ? () => { set({ steps: drop(b.steps, j) }); setOpen(''); } : undefined}
                        />
                      );
                    })}
                    <View style={{ alignSelf: 'flex-start' }}><Act title="+ Étape à répéter" color={T.accent} onPress={() => { set({ steps: [...b.steps, step('rec', 60, 'Trot')] }); setOpen(`${i}.${b.steps.length}`); }} /></View>
                    <Tools remove="Tout supprimer" {...tools} />
                  </View>
                </View>
              );
            })}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Big title="+ Étape" onPress={() => add(step('ez', 600))} />
              <Big title="+ Répétition" onPress={() => add({ type: 'repeat', times: 4, steps: [step('run', 60), step('rec', 60, 'Trot')] })} />
            </View>
          </View>
        )}

        <Title>Après la course</Title>
        <Input label="Sans GPS, un exercice par ligne (facultatif)" value={after} onChangeText={setAfter} multiline placeholder="Gainage 10 min" style={{ minHeight: 84 }} />
        {program && onDelete ? <View style={{ marginTop: 20, flexDirection: 'row' }}><Big title="Supprimer le programme" color={T.accent} onPress={() => remove(program)} /></View> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderTopColor: T.line }}>
        <Text style={{ fontSize: 15, color: errors.length ? T.accent : T.ink, marginBottom: 10, textAlign: 'center' }}>{missing || (hasDist(draft) ? `Environ ${hm(totalDur(draft))}, selon ton allure` : `${durText(totalDur(draft))} au total`)}</Text>
        <Pressable
          accessibilityRole="button" accessibilityState={{ disabled: !!missing }} disabled={!!missing}
          onPress={() => onSave(draft)}
          style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: missing ? T.line : T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
        >
          <Text style={{ fontSize: 17, fontWeight: '700', color: missing ? T.mut : '#fff' }}>Enregistrer le programme</Text>
        </Pressable>
      </View>
    </View>
  );
}

const Panel = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <View style={{ marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 16, backgroundColor: on ? T.band : 'transparent' }}>{children}</View>
);
const Times = ({ sign, label, disabled, onPress }: { sign: string; label: string; disabled: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ width: 44, height: 44, marginLeft: 6, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
    <Text style={{ fontSize: 22, fontWeight: '600', color: T.ink }}>{sign}</Text>
  </Pressable>
);
const Big = ({ title, onPress, color = T.ink }: { title: string; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 16, fontWeight: '700', color }}>{title}</Text>
  </Pressable>
);
