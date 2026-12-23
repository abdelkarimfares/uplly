import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Program, totalDur, uid } from '../../src/model';
import MonthGrid from '../components/MonthGrid';
import Profile from '../components/Profile';
import { Planned, addDays, byId, dayStart, hm, hour, relDay, sameDay } from '../lib';
import { GUTTER, T } from '../theme';

export type PlanProps = {
  programs: Program[];
  planned: Planned[];
  editing?: Planned; // séance à modifier, sinon création
  now?: number;
  bottom?: number; // marge du bas de l'écran
  onSave: (list: Planned[]) => void; // plusieurs séances si elle se répète
  onDelete: (p: Planned) => void;
  onClose: () => void;
};

const TIMES = [7 * 60, 12 * 60 + 30, 18 * 60 + 30];
const REPEAT: [number, string][] = [[1, 'Une fois'], [4, '4 semaines'], [8, '8 semaines']];
const minutes = (t: number) => new Date(t).getHours() * 60 + new Date(t).getMinutes();
const at = (day: number, min: number) => new Date(day).setHours(Math.floor(min / 60), min % 60, 0, 0);

/** Premier jour libre à partir de demain */
function freeDay(planned: Planned[], now: number) {
  let d = addDays(dayStart(now), 1);
  while (planned.some((p) => sameDay(p.at, d))) d = addDays(d, 1);
  return d;
}

/** Planifier ou modifier une séance : programme, jour, heure, répétition */
export default function Plan({ programs, planned, editing, now = Date.now(), bottom = 0, onSave, onDelete, onClose }: PlanProps) {
  const [programId, setProgramId] = useState(editing?.programId ?? programs[0]?.id);
  const [day, setDay] = useState(() => (editing ? Math.max(dayStart(editing.at), dayStart(now)) : freeDay(planned, now)));
  const [min, setMin] = useState(editing ? minutes(editing.at) : TIMES[2]);
  const [weeks, setWeeks] = useState(1);

  const others = planned.filter((p) => p.id !== editing?.id);
  const when = at(day, min);
  const past = when < now;
  const program = byId(programs, programId);
  const clash = others.filter((p) => sameDay(p.at, day)).map((p) => byId(programs, p.programId)?.name).filter(Boolean);
  const ready = !!program && !past;

  const save = () => {
    if (!program) return;
    if (editing) onSave([{ ...editing, programId: program.id, at: when }]);
    else onSave(Array.from({ length: weeks }, (_, i) => ({ id: uid(), programId: program.id, at: addDays(when, i * 7) })));
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 28 }}>
        <Pressable accessibilityRole="button" onPress={onClose} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: T.accent }}>Annuler</Text>
        </Pressable>
        <Text style={{ fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>{editing ? 'Modifier la séance' : 'Planifier une séance'}</Text>

        <Title>Programme</Title>
        {programs.length ? null : <Text style={{ fontSize: 15, color: T.mut }}>Crée d’abord un programme dans l’onglet Programmes.</Text>}
        {programs.map((p) => {
          const on = p.id === programId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${p.name}, ${hm(totalDur(p))}`}
              onPress={() => setProgramId(p.id)}
              style={{ borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8, backgroundColor: on ? T.accent : T.band }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: on ? '#fff' : T.ink }}>{p.name}</Text>
                  <Text style={{ fontSize: 14, color: on ? '#fff' : T.mut, marginTop: 1 }}>{hm(totalDur(p))}</Text>
                </View>
                <View style={{ width: 110 }}><Profile program={p} height={30} color={on ? '#fff' : undefined} /></View>
              </View>
            </Pressable>
          );
        })}

        <Title>Jour</Title>
        <MonthGrid now={now} value={day} planned={others.map((p) => p.at)} onChange={setDay} />
        {clash.length ? <Text style={{ fontSize: 14, color: T.mut, marginTop: 6 }}>Déjà prévu ce jour : {clash.join(', ')}</Text> : null}

        <Title>Heure</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Round label="15 minutes plus tôt" sign="−" onPress={() => setMin((min + 1425) % 1440)} />
          <Text accessibilityLiveRegion="polite" style={{ fontSize: 44, lineHeight: 52, fontWeight: '800', letterSpacing: -1, color: T.ink, fontVariant: ['tabular-nums'] }}>{hour(when)}</Text>
          <Round label="15 minutes plus tard" sign="+" onPress={() => setMin((min + 15) % 1440)} />
        </View>
        <Choices items={TIMES.map((t) => [t, hour(at(day, t))])} value={min} onChange={setMin} />

        {editing ? (
          <Pressable accessibilityRole="button" onPress={() => onDelete(editing)} style={{ marginTop: 28, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: T.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.accent }}>Supprimer du calendrier</Text>
          </Pressable>
        ) : (
          <>
            <Title>Répéter chaque semaine</Title>
            <Choices items={REPEAT} value={weeks} onChange={setWeeks} />
          </>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderTopColor: T.line }}>
        <Text style={{ fontSize: 15, color: past ? T.accent : T.ink, marginBottom: 10, textAlign: 'center' }}>
          {!program ? 'Choisis un programme' : past ? 'Cette heure est déjà passée' : `${program.name}, ${relDay(when, now)} à ${hour(when)}${weeks > 1 ? `, pendant ${weeks} semaines` : ''}`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={save}
          style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: ready ? T.accent : T.line, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
        >
          <Text style={{ fontSize: 17, fontWeight: '700', color: ready ? '#fff' : T.mut }}>{editing ? 'Enregistrer' : weeks > 1 ? `Planifier ${weeks} séances` : 'Planifier la séance'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const Title = ({ children }: { children: string }) => <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, marginTop: 24, marginBottom: 10 }}>{children}</Text>;

const Round = ({ sign, label, onPress }: { sign: string; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, backgroundColor: T.band, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 26, lineHeight: 30, fontWeight: '600', color: T.ink }}>{sign}</Text>
  </Pressable>
);

function Choices({ items, value, onChange }: { items: [number, string][]; value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      {items.map(([v, l]) => {
        const on = v === value;
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(v)} style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.ink : T.band }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: on ? '#fff' : T.ink }}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
