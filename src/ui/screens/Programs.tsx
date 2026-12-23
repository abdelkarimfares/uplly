import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Program, progDur } from '../../domain';
import Profile from '../components/Profile';
import { GUTTER, T } from '../theme';

export type ProgramsProps = { programs: Program[]; bottom?: number; onOpen: (p: Program) => void; onNew: () => void };

/** Liste provisoire des programmes, en attendant l'écran complet */
export default function Programs({ programs, bottom = 0, onOpen, onNew }: ProgramsProps) {
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 28 }}>
        <Text accessibilityRole="header" style={{ fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5, color: T.ink, marginBottom: 8 }}>Mes programmes</Text>
        {programs.length ? null : <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut }}>Tu n’as pas encore de programme. Crée le premier : échauffement, répétitions, retour au calme.</Text>}
        {programs.map((p, i) => (
          <Pressable
            key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, ${progDur(p)}`} accessibilityHint="Ouvre le programme pour le modifier" onPress={() => onOpen(p)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: T.line, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink }}>{p.name}</Text>
              <Text style={{ fontSize: 15, color: T.mut, marginTop: 1, fontVariant: ['tabular-nums'] }}>{progDur(p)}</Text>
            </View>
            <View style={{ width: 110 }}><Profile program={p} height={32} /></View>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderTopColor: T.line }}>
        <Pressable accessibilityRole="button" onPress={onNew} style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Créer un programme</Text>
        </Pressable>
      </View>
    </View>
  );
}
