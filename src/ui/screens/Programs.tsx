import React, { ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { KINDS, Program, Session, Step, byId, lastRun, progDur, relDay, stepText } from '../../domain';
import Profile from '../components/Profile';
import { Act } from '../components/StepRow';
import { GUTTER, KIND_COLOR, T } from '../theme';

export type ProgramsProps = {
  programs: Program[];
  sessions: Session[];
  now?: number;
  bottom?: number; // marge du bas de l'écran
  onEdit: (p: Program) => void;
  onNew: () => void;
};

/** Mes programmes : toucher un programme déplie sa séance, avec de quoi la modifier */
export default function Programs({ programs, sessions, now = Date.now(), bottom = 0, onEdit, onNew }: ProgramsProps) {
  const [open, setOpen] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const shown = useRef(programs.length);

  // Un programme créé arrive en bas de la liste : on l'amène à l'écran
  const follow = () => {
    if (programs.length > shown.current) list.current?.scrollToEnd({ animated: false });
    shown.current = programs.length;
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView ref={list} onContentSizeChange={follow} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 28 }}>
        <Text accessibilityRole="header" style={{ fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>Programmes</Text>
        {programs.length ? null : (
          <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut, marginTop: 8 }}>Tu n’as pas encore de programme. Crée le premier : échauffement, répétitions, retour au calme.</Text>
        )}
        {programs.map((p, i) => {
          const on = p.id === open;
          const last = lastRun(sessions, p.id);
          const when = last ? `Dernière fois : ${relDay(last.startedAt, now)}` : 'Pas encore couru';
          return (
            <View key={p.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: T.line }}>
              <Pressable
                accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={[p.name, progDur(p), p.goal, when].filter(Boolean).join(', ')}
                onPress={() => setOpen(on ? '' : p.id)} style={({ pressed }) => ({ paddingVertical: 16, opacity: pressed ? 0.6 : 1 })}
              >
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Text style={{ flex: 1, fontSize: 18, lineHeight: 23, fontWeight: '800', color: T.ink }}>{p.name}</Text>
                  <Text style={{ fontSize: 16, lineHeight: 23, fontWeight: '600', color: T.ink, fontVariant: ['tabular-nums'] }}>{progDur(p)}</Text>
                </View>
                {p.goal ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginTop: 2 }}>{p.goal}</Text> : null}
                <View style={{ marginTop: 12, borderBottomWidth: 1, borderBottomColor: T.line }}><Profile program={p} height={44} /></View>
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                  <Text style={{ flex: 1, fontSize: 14, color: T.mut }}>{when}</Text>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: T.accent }}>{on ? 'Fermer' : 'Voir la séance'}</Text>
                </View>
              </Pressable>
              {on ? <Details program={p} alt={byId(programs, p.altId)} onEdit={() => onEdit(p)} /> : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderTopColor: T.line }}>
        <Pressable accessibilityRole="button" onPress={onNew} style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Créer un programme</Text>
        </Pressable>
      </View>
    </View>
  );
}

const Details = ({ program: p, alt, onEdit }: { program: Program; alt?: Program; onEdit: () => void }) => (
  <View style={{ marginHorizontal: -12, marginBottom: 16, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4, borderRadius: 16, backgroundColor: T.band, gap: 12 }}>
    {p.blocks.map((b, i) =>
      b.type === 'step' ? <Line key={i} step={b} /> : (
        <View key={i} style={{ gap: 10 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Répéter {b.times} fois</Text>
          <View style={{ paddingLeft: 17, gap: 10 }}>{b.steps.map((x, j) => <Line key={j} step={x} />)}</View>
        </View>
      ),
    )}
    {p.after?.length ? (
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: T.ink }}>Après la course</Text>
        {p.after.map((x, i) => <Text key={i} style={{ fontSize: 15, lineHeight: 21, color: T.ink }}>{x}</Text>)}
      </View>
    ) : null}
    {alt ? <Text style={{ fontSize: 15, lineHeight: 21, color: T.mut }}>En cas de fatigue ou de douleur, fais plutôt « {alt.name} ».</Text> : null}
    <View style={{ alignSelf: 'flex-start' }}><Act title="Modifier le programme" color={T.accent} onPress={onEdit} /></View>
  </View>
);

const Line = ({ step }: { step: Step }) => (
  <View accessible style={{ flexDirection: 'row' }}>
    <View style={{ width: 5, borderRadius: 3, backgroundColor: KIND_COLOR[step.kind], marginRight: 12 }} />
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{KINDS[step.kind].label}</Text>
      <Text style={{ fontSize: 15, color: T.mut, fontVariant: ['tabular-nums'] }}>{stepText(step)}</Text>
    </View>
  </View>
);
