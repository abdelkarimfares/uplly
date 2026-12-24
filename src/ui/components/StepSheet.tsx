import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { KINDS, Kind, Step, estimate, fmtDist, fmtDur, fmtPace, newStep, parseDur, parsePace, stepText, typedDist, usualPace } from '../../domain';
import { KIND_COLOR, T } from '../theme';
import { Choices, Footer, Input, Stepper } from './Form';
import Sheet from './Sheet';
import { Tools } from './StepRow';

const ORDER: Kind[] = ['run', 'ez', 'walk', 'wu', 'rec', 'stride', 'cd']; // remplit bien les lignes à 390 px
const NOTES = ['Trot', 'Marche', 'Allure libre', 'En aisance'];
const PACE = { step: () => 5, min: 120, max: 900, format: (v: number) => fmtPace(v), parse: parsePace };
const same = (a: Step, b: Step) => a.kind === b.kind && stepText(a) === stepText(b);

export type StepSheetProps = {
  step: Step;
  isNew?: boolean;
  bottom: number;
  onSave: (s: Step) => void;
  onMove?: (s: Step, dir: -1 | 1) => void;
  canUp?: boolean;
  canDown?: boolean;
  onDelete?: () => void;
  onClose: () => void;
};

/** Panneau pour ajouter ou régler une étape. Rien ne change dans la séance avant le bouton rouge. */
export default function StepSheet({ step, isNew, bottom, onSave, onMove, canUp, canDown, onDelete, onClose }: StepSheetProps) {
  const [x, setX] = useState(step);
  const up = (p: Partial<Step>) => setX(estimate({ ...x, ...p }));
  // Tant que l'étape proposée n'a pas été touchée, chaque type apporte sa durée habituelle
  const pick = (kind: Kind) => (isNew && same(x, newStep(x.kind)) ? setX(newStep(kind)) : up({ kind }));
  // En changeant de mode, on garde une valeur équivalente, arrondie
  const toDist = () => up({ meters: Math.max(100, Math.round((x.dur / usualPace(x)) * 10) * 100) });
  const toTime = () => { const r = x.dur < 120 ? 5 : 30; up({ meters: undefined, dur: Math.max(5, Math.round(x.dur / r) * r) }); };

  const leave = () => {
    if (same(x, isNew ? newStep(x.kind) : step)) return onClose();
    Alert.alert(isNew ? 'Ne pas ajouter cette étape ?' : 'Abandonner les changements ?', 'Tes réglages seront perdus.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: onClose },
    ]);
  };

  return (
    <Sheet
      title={isNew ? 'Nouvelle étape' : 'Modifier l’étape'} onClose={leave}
      footer={<Footer info={`${KINDS[x.kind].label} : ${stepText(x)}`} title={isNew ? 'Ajouter l’étape' : 'Valider l’étape'} bottom={bottom} onPress={() => onSave(x)} />}
    >
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {ORDER.map((k) => <Chip key={k} title={KINDS[k].label} dot={KIND_COLOR[k]} on={k === x.kind} onPress={() => pick(k)} />)}
      </View>

      <Choices items={[['time', 'Temps'], ['dist', 'Distance']]} value={x.meters ? 'dist' : 'time'} onChange={(v) => { if (v === 'dist' && !x.meters) toDist(); if (v === 'time' && x.meters) toTime(); }} />
      <View style={{ flexDirection: 'row', marginTop: 10, marginBottom: 18 }}>
        {x.meters ? (
          <Stepper key="dist" label="Distance" value={x.meters} step={(v) => (v < 1000 ? 50 : v < 5000 ? 100 : 500)} min={20} max={100000} format={fmtDist} parse={typedDist} onChange={(meters) => up({ meters })} />
        ) : (
          <Stepper key="time" label="Durée en minutes et secondes" value={x.dur} step={(v) => (v < 120 ? 5 : v < 600 ? 30 : 60)} min={5} max={4 * 3600} format={fmtDur} parse={parseDur} onChange={(dur) => up({ dur })} />
        )}
      </View>

      <Choices
        items={[['pace', 'Allure cible'], ['free', 'Sans allure']]}
        value={x.paceMin ? 'pace' : 'free'}
        onChange={(v) => up(v === 'pace' ? { paceMin: x.paceMin ?? 345, paceMax: x.paceMax ?? 355, note: undefined } : { paceMin: undefined, paceMax: undefined })}
      />
      {x.paceMin ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
          <Stepper label="Allure minimum par kilomètre" value={x.paceMin} {...PACE} onChange={(paceMin) => up({ paceMin })} />
          <Text style={{ fontSize: 15, color: T.mut }}>à</Text>
          <Stepper label="Allure maximum par kilomètre" value={x.paceMax ?? x.paceMin} {...PACE} onChange={(paceMax) => up({ paceMax })} />
        </View>
      ) : (
        <View style={{ marginTop: 10, gap: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NOTES.map((n) => <Chip key={n} title={n} on={x.note === n} onPress={() => up({ note: x.note === n ? undefined : n })} />)}
          </View>
          <Input bare label="Consigne" value={x.note ?? ''} placeholder="Autre consigne (facultatif)" onChangeText={(t) => up({ note: t || undefined })} />
        </View>
      )}
      {isNew ? null : <View style={{ marginTop: 10 }}><Tools onUp={canUp ? () => onMove?.(x, -1) : undefined} onDown={canDown ? () => onMove?.(x, 1) : undefined} onDelete={onDelete} /></View>}
    </Sheet>
  );
}

const Chip = ({ title, dot, on, onPress }: { title: string; dot?: string; on: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexGrow: dot ? 1 : 0, flexDirection: 'row', minHeight: 40, paddingHorizontal: 12, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? T.ink : T.line, backgroundColor: on ? T.ink : T.bg }}>
    {dot ? <View style={{ width: 10, height: 10, borderRadius: 5, marginRight: 8, backgroundColor: dot }} /> : null}
    <Text style={{ fontSize: 14, fontWeight: '600', color: on ? '#fff' : T.ink }}>{title}</Text>
  </Pressable>
);
