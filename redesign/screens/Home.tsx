import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Goals, Planned, Program, RecordedSession, Session, longDate } from '../../src/domain';
import Activity from '../components/Activity';
import Calendar, { Link } from '../components/Calendar';
import Performance from '../components/Performance';
import { GUTTER, T } from '../../src/ui/theme';

export type HomeProps = {
  sessions: RecordedSession[]; // de la plus récente à la plus ancienne, comme dans le store
  programs: Program[];
  goals: Goals;
  planned: Planned[];
  now?: number;
  onStart: (p: Program) => void;
  onOpenSession: (s: Session) => void;
  onOpenPlanned: (p: Planned) => void;
  onPlan: () => void;
  onHistory: () => void;
};

/** Accueil : calendrier vertical, résumé de la semaine, dernières séances */
export default function Home({ sessions, programs, goals, planned, now = Date.now(), onStart, onOpenSession, onOpenPlanned, onPlan, onHistory }: HomeProps) {
  const band = <View style={{ height: 8, backgroundColor: T.band }} />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: T.bg }} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 14, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.6, color: T.accent }}>Uplly</Text>
        <Text style={{ fontSize: 15, color: T.mut }}>{longDate(now)}</Text>
      </View>
      <Calendar {...{ now, planned, sessions, programs, onStart, onOpenPlanned, onOpenSession, onPlan }} />
      {band}
      <Performance now={now} sessions={sessions} goals={goals} />
      {band}
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink }}>Dernières séances</Text>
        {sessions.length ? <Link title="Tout voir" onPress={onHistory} /> : null}
      </View>
      {sessions.length ? null : (
        <Text style={{ paddingHorizontal: GUTTER, paddingVertical: 12, fontSize: 15, lineHeight: 21, color: T.mut }}>Ta première course apparaîtra ici, avec son tracé et ton allure.</Text>
      )}
      {sessions.slice(0, 3).map((x, i) => (
        <View key={x.id}>
          {i ? <View style={{ height: 1, backgroundColor: T.line, marginHorizontal: GUTTER }} /> : null}
          <Activity session={x} now={now} onPress={() => onOpenSession(x)} />
        </View>
      ))}
    </ScrollView>
  );
}
