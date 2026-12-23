import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { KINDS, Kind, Step, estimate, fmtDur, fmtPace, parseDist, parseDur, parsePace, stepText, usualPace } from '../../domain';
import { KIND_COLOR, T } from '../theme';
import { Choices, Input, Stepper } from './Form';

const NOTES = ['Trot', 'Marche', 'Allure libre', 'En aisance'];

type Props = { step: Step; mark: string; open: boolean; onToggle: () => void; onChange: (s: Step) => void; onUp?: () => void; onDown?: () => void; onDelete?: () => void };

/** Une étape : une ligne lisible, qui s'ouvre pour être réglée */
export default function StepRow({ step: x, mark, open, onToggle, onChange, onUp, onDown, onDelete }: Props) {
  const up = (p: Partial<Step>) => onChange(estimate({ ...x, ...p }));
  // En changeant de mode, on garde une valeur équivalente, arrondie
  const toDist = () => up({ meters: Math.max(100, Math.round((x.dur / usualPace(x)) * 10) * 100) });
  const toTime = () => { const r = x.dur < 120 ? 5 : 30; up({ meters: undefined, dur: Math.max(5, Math.round(x.dur / r) * r) }); };
  const paced = !!x.paceMin;
  const pace = { step: () => 5, min: 120, max: 900, format: (v: number) => fmtPace(v), parse: parsePace };
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${KINDS[x.kind].label}, ${stepText(x)}`} onPress={onToggle} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ width: 24, fontSize: 16, fontWeight: '700', color: T.mut }}>{mark}</Text>
        <View style={{ width: 5, alignSelf: 'stretch', borderRadius: 3, backgroundColor: KIND_COLOR[x.kind], marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{KINDS[x.kind].label}</Text>
          <Text style={{ fontSize: 15, color: T.mut, fontVariant: ['tabular-nums'] }}>{stepText(x)}</Text>
        </View>
        <Text style={{ fontSize: 14, fontWeight: '700', color: T.accent, paddingLeft: 8 }}>{open ? 'Fermer' : 'Régler'}</Text>
      </Pressable>

      {open ? (
        <View style={{ paddingTop: 6, paddingBottom: 16, gap: 14 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(KINDS) as Kind[]).map((k) => (
              <Chip key={k} title={KINDS[k].label} on={k === x.kind} onPress={() => up({ kind: k })} />
            ))}
          </View>
          <Choices bg="#fff" items={[['time', 'Temps'], ['dist', 'Distance']]} value={x.meters ? 'dist' : 'time'} onChange={(v) => { if (v === 'dist' && !x.meters) toDist(); if (v === 'time' && x.meters) toTime(); }} />
          <View style={{ flexDirection: 'row' }}>
            {x.meters ? (
              <Stepper key="dist" label="Distance (m)" value={x.meters} step={(v) => (v < 1000 ? 50 : v < 5000 ? 100 : 500)} min={20} max={100000} format={String} parse={parseDist} onChange={(meters) => up({ meters })} />
            ) : (
              <Stepper key="time" label="Durée (min:s)" value={x.dur} step={(v) => (v < 120 ? 5 : v < 600 ? 30 : 60)} min={5} max={4 * 3600} format={fmtDur} parse={parseDur} onChange={(dur) => up({ dur })} />
            )}
          </View>
          <Choices
            bg="#fff"
            items={[['pace', 'Allure cible'], ['free', 'Sans allure']]}
            value={paced ? 'pace' : 'free'}
            onChange={(v) => up(v === 'pace' ? { paceMin: x.paceMin ?? 345, paceMax: x.paceMax ?? 355, note: undefined } : { paceMin: undefined, paceMax: undefined })}
          />
          {paced ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Stepper label="De (min/km)" value={x.paceMin!} {...pace} onChange={(paceMin) => up({ paceMin })} />
              <Stepper label="À (min/km)" value={x.paceMax ?? x.paceMin!} {...pace} onChange={(paceMax) => up({ paceMax })} />
            </View>
          ) : (
            <View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {NOTES.map((n) => <Chip key={n} title={n} on={x.note === n} onPress={() => up({ note: x.note === n ? undefined : n })} />)}
              </View>
              <Input label="Consigne" value={x.note ?? ''} placeholder="Rapide et relâché" onChangeText={(t) => up({ note: t || undefined })} />
            </View>
          )}
          <Tools {...{ onUp, onDown, onDelete }} />
        </View>
      ) : null}
    </View>
  );
}

export const Tools = ({ onUp, onDown, onDelete, remove = 'Supprimer' }: { remove?: string; onUp?: () => void; onDown?: () => void; onDelete?: () => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
    {onUp ? <Act title="Monter" onPress={onUp} /> : null}
    {onDown ? <Act title="Descendre" onPress={onDown} /> : null}
    {onDelete ? <View style={{ marginLeft: 'auto' }}><Act title={remove} color={T.accent} onPress={onDelete} /></View> : null}
  </View>
);

export const Act = ({ title, onPress, color = T.ink }: { title: string; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
    <Text style={{ fontSize: 15, fontWeight: '700', color }}>{title}</Text>
  </Pressable>
);

const Chip = ({ title, on, onPress }: { title: string; on: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 20, justifyContent: 'center', borderWidth: 1, borderColor: on ? T.ink : T.line, backgroundColor: on ? T.ink : '#fff' }}>
    <Text style={{ fontSize: 14, fontWeight: '600', color: on ? '#fff' : T.ink }}>{title}</Text>
  </Pressable>
);
