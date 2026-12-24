import React, { ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Program, Session, byId, hasDist, hm, lastRun, progDur, relDay, shortPast, summary, totalDur } from '../../domain';
import { Footer } from '../components/Form';
import Sheet from '../components/Sheet';
import StepRow, { Chevron, RepeatBox, RepeatHead } from '../components/StepRow';
import { GUTTER, T } from '../theme';

export type ProgramsProps = {
  programs: Program[];
  sessions: Session[];
  now?: number;
  bottom?: number; // marge du bas de l'écran, pour le panneau (la liste s'arrête à la barre du bas)
  onEdit: (p: Program) => void;
  onNew: () => void;
};

/** Mes programmes : deux lignes par programme ; en toucher un ouvre sa séance */
export default function Programs({ programs, sessions, now = Date.now(), bottom = 0, onEdit, onNew }: ProgramsProps) {
  const [open, setOpen] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const shown = useRef(programs.length);
  const current = byId(programs, open);

  // Un programme créé arrive en bas de la liste : on l'amène à l'écran
  const follow = () => {
    if (programs.length > shown.current) list.current?.scrollToEnd({ animated: false });
    shown.current = programs.length;
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView ref={list} onContentSizeChange={follow} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: 10 }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>Programmes</Text>
          {programs.length ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Créer un programme" onPress={onNew} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
              <View style={{ position: 'absolute', width: 18, height: 2.4, borderRadius: 2, backgroundColor: '#fff' }} />
              <View style={{ position: 'absolute', width: 2.4, height: 18, borderRadius: 2, backgroundColor: '#fff' }} />
            </Pressable>
          ) : null}
        </View>
        {programs.length ? null : <Empty onNew={onNew} />}
        {programs.map((p, i) => {
          const last = lastRun(sessions, p.id);
          return (
            <Pressable
              key={p.id} accessibilityRole="button" accessibilityHint="Voir la séance"
              accessibilityLabel={[p.name, progDur(p), summary(p), last && `dernière fois ${relDay(last.startedAt, now)}`].filter(Boolean).join(', ')}
              onPress={() => setOpen(p.id)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 76, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: T.line, opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: T.ink }}>{p.name}</Text>
                <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginTop: 1, fontVariant: ['tabular-nums'] }}>{summary(p)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', paddingLeft: 12 }}>
                <Text style={{ fontSize: 16, lineHeight: 23, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}>{progDur(p)}</Text>
                {last ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginTop: 1 }}>{shortPast(last.startedAt, now)}</Text> : null}
              </View>
              <Chevron />
            </Pressable>
          );
        })}
      </ScrollView>
      {current ? (
        <Details program={current} alt={byId(programs, current.altId)} last={lastRun(sessions, current.id)} {...{ now, bottom }} onClose={() => setOpen('')} onEdit={() => { setOpen(''); onEdit(current); }} />
      ) : null}
    </View>
  );
}

/** La séance d'un programme, à lire avant de courir ou de la modifier */
function Details({ program: p, alt, last, now, bottom, onClose, onEdit }: { program: Program; alt?: Program; last?: Session; now: number; bottom: number; onClose: () => void; onEdit: () => void }) {
  const total = hasDist(p) ? `Environ ${hm(totalDur(p))}` : `${hm(totalDur(p))} au total`;
  const end = p.blocks.length - 1;
  return (
    <Sheet
      title={p.name} closeLabel="Fermer" onClose={onClose}
      footer={<Footer info={`${total}, ${last ? `dernière fois ${relDay(last.startedAt, now)}` : 'pas encore couru'}`} title="Modifier le programme" bottom={bottom} onPress={onEdit} />}
    >
      {p.goal ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginBottom: 10 }}>{p.goal}</Text> : null}
      {p.blocks.map((b, i) =>
        b.type === 'step' ? <StepRow key={i} step={b} first={!i} last={i === end} /> : (
          <RepeatBox key={i}>
            <RepeatHead times={b.times} first={!i} minHeight={54} />
            {b.steps.map((x, j) => <StepRow key={j} step={x} last={i === end && j === b.steps.length - 1} />)}
          </RepeatBox>
        ),
      )}
      {p.after?.length ? (
        <View style={{ gap: 4, marginTop: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Après la course</Text>
          {p.after.map((x, i) => <Text key={i} style={{ fontSize: 15, lineHeight: 21, color: T.ink }}>{x}</Text>)}
        </View>
      ) : null}
      {alt ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginTop: 14 }}>En cas de fatigue ou de douleur, fais plutôt « {alt.name} ».</Text> : null}
    </Sheet>
  );
}

const Empty = ({ onNew }: { onNew: () => void }) => (
  <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingBottom: 100 }}>
    <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, textAlign: 'center' }}>Aucun programme</Text>
    <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut, textAlign: 'center', marginTop: 6, marginBottom: 20 }}>Crée ta première séance, étape par étape.</Text>
    <Pressable accessibilityRole="button" onPress={onNew} style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Créer un programme</Text>
    </Pressable>
  </View>
);
