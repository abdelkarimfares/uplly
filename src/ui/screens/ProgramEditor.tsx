import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Block, LapError, Program, Step, cleanProgram, durText, fromText, hasDist, hm, newStep, nextKind, sameProgram, toText, totalDur, uid } from '../../domain';
import { Close, Footer, Input, Title } from '../components/Form';
import StepRow, { Act, Rail, Tools } from '../components/StepRow';
import StepSheet from '../components/StepSheet';
import { GUTTER, T } from '../theme';

export type ProgramEditorProps = {
  program?: Program; // à modifier, sinon création
  bottom?: number;
  onSave: (p: Program) => void;
  onDelete?: (p: Program) => void;
  onClose: () => void;
};

const MODEL = '1. Échauffement : 15 min, 7:00–7:30/km\n2. Répéter 3 fois :\n   • Course : 8 min, 5:45–5:55/km\n   • Récupération : 2 min, trot\n3. Retour au calme : 10 min, allure libre';
/** Étape ouverte dans le panneau : bloc i, et j si elle est dans une répétition */
type Target = { i: number; j?: number; step: Step; isNew?: boolean };

function swap<X>(l: X[], i: number, j: number) {
  const n = [...l];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}
const put = <X,>(l: X[], i: number, x: X) => l.map((y, k) => (k === i ? x : y));
const drop = <X,>(l: X[], i: number) => l.filter((_, k) => k !== i);

/** Créer ou modifier un programme : une ligne verticale d'étapes, ou la séance écrite en texte */
export default function ProgramEditor({ program, bottom = 0, onSave, onDelete, onClose }: ProgramEditorProps) {
  const [id] = useState(() => program?.id ?? uid()); // fixe : enregistrer deux fois ne crée pas de double
  const [name, setName] = useState(program?.name ?? '');
  const [goal, setGoal] = useState(program?.goal ?? '');
  const [after, setAfter] = useState((program?.after ?? []).join('\n'));
  const [showAfter, setShowAfter] = useState(!!after);
  const [blocks, setBlocks] = useState<Block[]>(program?.blocks ?? []);
  const [target, setTarget] = useState<Target | null>(null);
  const [options, setOptions] = useState(-1); // répétition dont on voit « Monter, Descendre, Supprimer »
  const [mode, setMode] = useState<'steps' | 'text'>('steps');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<LapError[]>([]);

  const write = (t: string) => {
    const r = fromText(t);
    setText(t);
    setErrors(r.errors);
    setBlocks(r.blocks);
  };
  const change = () => {
    if (errors.length) return; // on garde le texte tant qu'il reste une ligne à corriger
    if (mode === 'steps') setText(toText(blocks));
    setOptions(-1);
    setMode(mode === 'steps' ? 'text' : 'steps');
  };

  /** Change la liste où se trouve l'étape ouverte : la séance, ou les étapes d'une répétition */
  const edit = ({ i, j }: Target, f: <X extends Block>(l: X[], k: number) => X[]) => {
    const b = blocks[i];
    setBlocks(j === undefined ? f(blocks, i) : b.type === 'repeat' ? put(blocks, i, { ...b, steps: f(b.steps, j) }) : blocks);
    setTarget(null);
  };
  const siblings = target ? (target.j === undefined ? blocks : (blocks[target.i] as Extract<Block, { type: 'repeat' }>).steps) : [];
  const at = target ? target.j ?? target.i : 0;
  const addStep = () => {
    const last = blocks[blocks.length - 1];
    const kind = last?.type === 'repeat' ? 'cd' : nextKind(last?.kind);
    setTarget({ i: blocks.length, step: newStep(kind), isNew: true });
  };
  const addRepeat = () => setBlocks([...blocks, { type: 'repeat', times: 4, steps: [{ type: 'step', kind: 'run', dur: 60 }, { type: 'step', kind: 'rec', dur: 60, note: 'Trot' }] }]);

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
  const confirmDelete = (title: string, message: string | undefined, onPress: () => void) =>
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 6 }}>
          <TextInput
            accessibilityLabel="Nom du programme" value={name} onChangeText={(t) => setName(t.replace(/\n/g, ' '))} placeholder="Nom du programme" placeholderTextColor={T.hint}
            multiline scrollEnabled={false} submitBehavior="blurAndSubmit" returnKeyType="done"
            style={{ flex: 1, minWidth: 0, minHeight: 44, paddingTop: 5, paddingBottom: 5, paddingHorizontal: 0, fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}
          />
          <Close onPress={leave} />
        </View>
        <TextInput
          accessibilityLabel="But, facultatif" value={goal} onChangeText={(t) => setGoal(t.replace(/\n/g, ' '))} placeholder="Ajouter un but (facultatif)" placeholderTextColor={T.mut}
          multiline scrollEnabled={false} submitBehavior="blurAndSubmit" returnKeyType="done"
          style={{ minHeight: 44, paddingTop: 11, paddingBottom: 11, paddingHorizontal: 0, fontSize: 16, lineHeight: 22, color: T.ink }}
        />
        <View style={{ height: 8, marginTop: 10, marginHorizontal: -GUTTER, backgroundColor: T.band }} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 4 }}>
          <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>Séance</Text>
          <Act title={mode === 'steps' ? 'Écrire en texte' : 'Revenir aux étapes'} color={errors.length ? T.mut : T.accent} onPress={change} />
        </View>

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
              {text.trim() ? null : <Act title="Utiliser l’exemple" color={T.accent} onPress={() => write(MODEL)} />}
            </View>
          </View>
        ) : (
          <View>
            {blocks.length ? null : (
              <Rail first dashed mark={<View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: T.hint }} />}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '700', color: T.ink }}>Aucune étape</Text>
                  <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut }}>Commence par un échauffement</Text>
                </View>
              </Rail>
            )}
            {blocks.map((b, i) => {
              if (b.type === 'step') return <StepRow key={i} step={b} first={!i} onPress={() => setTarget({ i, step: b })} />;
              const times = (n: number) => setBlocks(put(blocks, i, { ...b, times: n }));
              const move = (to: number) => { setBlocks(swap(blocks, i, to)); setOptions(to); };
              return (
                <View key={i} style={{ borderRadius: 16, backgroundColor: T.band, paddingHorizontal: 12, marginHorizontal: -12 }}>
                  <Rail first={!i} mark={<View style={{ minWidth: 26, height: 24, paddingHorizontal: 4, borderRadius: 12, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>×{b.times}</Text></View>}>
                    <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: 16, fontWeight: '800', color: T.ink }}>Répéter {b.times} fois</Text>
                    <Times sign="−" label="Une répétition de moins" disabled={b.times <= 1} onPress={() => times(b.times - 1)} />
                    <Times sign="+" label="Une répétition de plus" disabled={b.times >= 99} onPress={() => times(b.times + 1)} />
                  </Rail>
                  {b.steps.map((x, j) => <StepRow key={j} step={x} onPress={() => setTarget({ i, j, step: x })} />)}
                  <Rail minHeight={48}>
                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Act title="+ Étape à répéter" color={T.accent} onPress={() => setTarget({ i, j: b.steps.length, step: newStep(nextKind(b.steps[b.steps.length - 1]?.kind)), isNew: true })} />
                      <Act title={options === i ? 'Fermer' : 'Options'} onPress={() => setOptions(options === i ? -1 : i)} />
                    </View>
                  </Rail>
                  {options === i ? (
                    <Rail minHeight={48}>
                      <View style={{ flex: 1 }}>
                        <Tools
                          onUp={i ? () => move(i - 1) : undefined}
                          onDown={i < blocks.length - 1 ? () => move(i + 1) : undefined}
                          onDelete={() => confirmDelete('Supprimer cette répétition ?', 'Ses étapes seront supprimées aussi.', () => { setBlocks(drop(blocks, i)); setOptions(-1); })}
                        />
                      </View>
                    </Rail>
                  ) : null}
                </View>
              );
            })}
            <Rail last dashed={!blocks.length} minHeight={72} mark={<View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: T.ink, alignItems: 'center', justifyContent: 'center' }}><View style={{ position: 'absolute', width: 10, height: 2, backgroundColor: T.ink }} /><View style={{ position: 'absolute', width: 2, height: 10, backgroundColor: T.ink }} /></View>}>
              <View style={{ flex: 1, flexDirection: 'row', gap: 10 }}>
                <Big title="Étape" label="Ajouter une étape" onPress={addStep} />
                <Big title="Répétition" label="Ajouter une répétition" onPress={addRepeat} />
              </View>
            </Rail>
          </View>
        )}

        {showAfter ? (
          <View>
            <Title>Après la course</Title>
            <Input bare autoFocus={!after} label="Exercices après la course, un par ligne" value={after} onChangeText={setAfter} multiline placeholder={'Un exercice par ligne\nGainage 10 min'} style={{ minHeight: 84 }} />
          </View>
        ) : blocks.length ? (
          <View style={{ alignSelf: 'flex-start', marginLeft: mode === 'steps' ? 36 : 0 }}><Act title="+ Exercice après la course" color={T.accent} onPress={() => setShowAfter(true)} /></View>
        ) : null}
        {program && onDelete ? (
          <View style={{ marginTop: 20, flexDirection: 'row' }}>
            <Big title="Supprimer le programme" color={T.accent} onPress={() => confirmDelete(`Supprimer « ${program.name} » ?`, 'Tes séances passées restent dans ton historique.', () => onDelete(program))} />
          </View>
        ) : null}
      </ScrollView>

      <Footer
        info={missing || (hasDist(draft) ? `Environ ${hm(totalDur(draft))}, selon ton allure` : `${durText(totalDur(draft))} au total`)}
        alert={!!errors.length} title="Enregistrer le programme" disabled={!!missing} bottom={bottom} onPress={() => onSave(draft)}
      />

      {target ? (
        <StepSheet
          step={target.step} isNew={target.isNew} bottom={bottom} onClose={() => setTarget(null)}
          onSave={(x) => edit(target, (l, k) => (target.isNew ? [...l, x as never] : put(l, k, x as never)))}
          canUp={at > 0} canDown={at < siblings.length - 1}
          onMove={(x, dir) => edit(target, (l, k) => swap(put(l, k, x as never), k, k + dir))}
          onDelete={target.j === undefined || siblings.length > 1 ? () => confirmDelete('Supprimer cette étape ?', undefined, () => edit(target, drop)) : undefined}
        />
      ) : null}
    </View>
  );
}

const Times = ({ sign, label, disabled, onPress }: { sign: string; label: string; disabled: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ width: 44, height: 44, marginLeft: 6, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
    <Text style={{ fontSize: 22, fontWeight: '600', color: T.ink }}>{sign}</Text>
  </Pressable>
);
const Big = ({ title, label = title, onPress, color = T.ink }: { title: string; label?: string; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 16, fontWeight: '700', color }}>{title}</Text>
  </Pressable>
);
