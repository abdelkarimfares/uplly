import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Program, Session, totalDur } from '../../src/model';
import { Planned, addDays, byId, dayStart, hm, hour, km1, relDay, sameDay, shortDay, upcoming } from '../lib';
import { GUTTER, T } from '../theme';
import Profile from './Profile';

type Props = {
  now: number;
  planned: Planned[];
  sessions: Session[];
  programs: Program[];
  onStart: (p: Program) => void;
  onOpenPlanned: (p: Planned) => void;
  onOpenSession: (s: Session) => void;
  onPlan: () => void;
};

/** Calendrier vertical : un jour par ligne, la prochaine séance ressort en rouge */
export default function Calendar({ now, planned, sessions, programs, onStart, onOpenPlanned, onOpenSession, onPlan }: Props) {
  const [days, setDays] = useState(7);
  const todo = upcoming(planned, sessions, now).filter((p) => byId(programs, p.programId));
  const next = todo[0];
  const title = !next ? 'Aucune séance prévue' : next.at < now ? `Séance de ${hour(next.at)} à faire` : `Séance ${relDay(next.at, now)} à ${hour(next.at)}`;
  const lastPlan = todo.length ? todo[todo.length - 1].at : 0;
  const others = todo.length - 1;
  const sub = !next
    ? 'Choisis un programme et un jour, il s’affichera ici.'
    : others > 0 ? `${others} autre${others > 1 ? 's' : ''} séance${others > 1 ? 's' : ''} à venir ensuite` : 'Rien d’autre de prévu ensuite';

  return (
    <View style={{ paddingHorizontal: GUTTER, paddingBottom: 12 }}>
      <View accessibilityRole="alert">
        <Text style={{ fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>{title}</Text>
        <Text style={{ fontSize: 15, color: T.mut, marginTop: 2, marginBottom: 14 }}>{sub}</Text>
      </View>

      {Array.from({ length: days }, (_, i) => {
        const day = addDays(dayStart(now), i);
        const plans = todo.filter((p) => sameDay(p.at, day));
        const done = sessions.filter((x) => sameDay(x.startedAt, day));
        const today = i === 0;
        const empty = !plans.length && !done.length;
        return (
          <View key={day} style={{ flexDirection: 'row' }}>
            <View style={{ width: 54, flexDirection: 'row', alignItems: 'center', height: 44, gap: 4 }}>
              <Text style={{ width: 28, fontSize: 13, color: today ? T.ink : T.mut, fontWeight: today ? '700' : '400' }}>{shortDay(day)}</Text>
              <Text style={{ fontSize: 17, fontWeight: empty && !today ? '500' : '800', color: empty && !today ? T.mut : T.ink, fontVariant: ['tabular-nums'] }}>{new Date(day).getDate()}</Text>
            </View>

            {/* Le fil des jours */}
            <View style={{ width: 28, alignItems: 'center' }}>
              <View style={{ position: 'absolute', top: today ? 22 : 0, bottom: i === days - 1 ? undefined : 0, height: i === days - 1 ? 22 : undefined, width: 2, backgroundColor: T.line }} />
              <View
                style={{
                  marginTop: empty ? 18 : 15, width: empty ? 8 : 14, height: empty ? 8 : 14, borderRadius: 7,
                  backgroundColor: plans.length ? T.accent : done.length ? T.good : today ? T.ink : T.line, borderWidth: empty ? 0 : 2, borderColor: '#fff',
                }}
              />
            </View>

            <View style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
              {done.map((x) => (
                <Row key={x.id} title={x.programName} right={`${km1(x.dist)} km`} sub="Terminée" onPress={() => onOpenSession(x)} />
              ))}
              {plans.map((p) => {
                const prog = byId(programs, p.programId)!;
                if (p !== next) return <Row key={p.id} title={prog.name} right={hour(p.at)} onPress={() => onOpenPlanned(p)} />;
                return (
                  <View key={p.id} style={{ backgroundColor: T.accent, borderRadius: 16, padding: 14, marginVertical: 4 }}>
                    <Pressable accessibilityRole="button" onPress={() => onOpenPlanned(p)}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                        <Text style={{ flex: 1, fontSize: 18, fontWeight: '800', color: '#fff' }}>{prog.name.replace(/ (min|s|km)$/, '\u00a0$1')}</Text>
                        <Text style={{ fontSize: 15, fontWeight: '600', color: '#fff' }}>{hm(totalDur(prog))}</Text>
                      </View>
                      {prog.goal ? <Text style={{ fontSize: 14, lineHeight: 19, color: '#fff', marginTop: 2 }}>{prog.goal}</Text> : null}
                      <View style={{ marginTop: 12 }}><Profile program={prog} color="#fff" /></View>
                    </Pressable>
                    {today ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => onStart(prog)}
                        style={({ pressed }) => ({ marginTop: 12, height: 46, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
                      >
                        <Text style={{ fontSize: 16, fontWeight: '700', color: T.accent }}>Démarrer</Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
              {empty ? <Text style={{ fontSize: 15, color: T.mut }}>{today ? 'Rien aujourd’hui' : day < lastPlan ? 'Repos' : 'Rien de prévu'}</Text> : null}
            </View>
          </View>
        );
      })}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Link title={days === 7 ? 'Voir 4 semaines' : 'Réduire à 7 jours'} onPress={() => setDays(days === 7 ? 28 : 7)} />
        <Link title="Planifier une séance" onPress={onPlan} />
      </View>
    </View>
  );
}

const Row = ({ title, right, sub, onPress }: { title: string; right: string; sub?: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}>
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{title}</Text>
      {sub ? <Text style={{ fontSize: 13, color: T.good }}>{sub}</Text> : null}
    </View>
    <Text style={{ fontSize: 15, color: T.ink, fontVariant: ['tabular-nums'] }}>{right}</Text>
  </Pressable>
);

export const Link = ({ title, onPress }: { title: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 15, fontWeight: '700', color: T.accent }}>{title}</Text>
  </Pressable>
);
