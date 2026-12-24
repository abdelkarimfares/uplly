import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Program, byId, progDur, summary } from '../../domain';
import { Footer } from '../components/Form';
import { Act } from '../components/StepRow';
import { GUTTER, T } from '../theme';

/** État du GPS avant le départ : précision en mètres une fois la position trouvée */
export type GpsFix = 'searching' | 'denied' | number;

export type SeanceProps = {
  programs: Program[];
  gps: GpsFix;
  onStart: (p: Program | null) => void;
  onNewProgram: () => void;
  onOpenSettings: () => void;
};

/** Onglet Séance : choisir une course libre ou un programme, puis démarrer */
export default function Seance({ programs, gps, onStart, onNewProgram, onOpenSettings }: SeanceProps) {
  const [picked, setPicked] = useState(''); // '' = course libre
  const program = byId(programs, picked) ?? null;
  const info = program
    ? `${program.name}, ${progDur(program)} au total`
    : gps === 'denied' ? 'Course libre, sans GPS : le temps seulement' : 'Course libre : tu ajoutes les tours toi-même';

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 14 }}>
          <Text accessibilityRole="header" style={{ fontSize: 27, lineHeight: 44, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>Séance</Text>
          {gps !== 'denied' ? (
            <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: gps === 'searching' ? T.rail : T.ink }} />
              <Text style={{ fontSize: 15, color: T.mut, fontVariant: ['tabular-nums'] }}>
                {gps === 'searching' ? 'Recherche de ta position…' : `Position trouvée, précision ${Math.round(gps)} m`}
              </Text>
            </View>
          ) : null}
        </View>

        {gps === 'denied' ? (
          <View style={{ marginHorizontal: GUTTER, marginBottom: 14, padding: 16, paddingBottom: 6, borderRadius: 14, backgroundColor: T.band }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 4 }}>Uplly n’a pas accès à ta position</Text>
            <Text style={{ fontSize: 15, lineHeight: 21, color: T.ink }}>Sans elle, seul le temps est compté. Autorise-la dans Réglages, Uplly, Position.</Text>
            <View style={{ alignSelf: 'flex-start' }}><Act title="Ouvrir les Réglages" color={T.accent} onPress={onOpenSettings} /></View>
          </View>
        ) : null}

        <View style={{ paddingHorizontal: GUTTER }}>
          <Option on={!program} name="Course libre" sub="Temps, distance et allure. Touche « Tour » pour couper un tour." onPress={() => setPicked('')} />
        </View>
        <View style={{ height: 8, backgroundColor: T.band, marginTop: 6 }} />

        <View style={{ paddingHorizontal: GUTTER, paddingTop: 22 }}>
          <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '800', color: T.ink }}>Suivre un programme</Text>
          {programs.length ? (
            <View style={{ marginTop: 4 }}>
              {programs.map((p, i) => (
                <Option key={p.id} first={!i} on={p.id === program?.id} name={p.name} sub={summary(p)} dur={progDur(p)} onPress={() => setPicked(p.id)} />
              ))}
            </View>
          ) : (
            <>
              <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut, marginTop: 8 }}>Tu n’as pas encore de programme. Crée-en un pour être guidé étape par étape, à la voix.</Text>
              <View style={{ alignSelf: 'flex-start' }}><Act title="Créer un programme" color={T.accent} onPress={onNewProgram} /></View>
            </>
          )}
        </View>
      </ScrollView>
      {/* La barre du bas tient la marge de l'écran */}
      <Footer info={info} title="Démarrer" bottom={0} onPress={() => onStart(program)} />
    </View>
  );
}

function Option({ on, first = true, name, sub, dur, onPress }: { on: boolean; first?: boolean; name: string; sub: string; dur?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={[name, dur, sub].filter(Boolean).join(', ')} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 76, paddingVertical: 14, borderTopWidth: first ? 0 : 1, borderTopColor: T.line, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 7 : 2, borderColor: on ? T.accent : T.rail, marginRight: 14 }} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: on ? T.accent : T.ink }}>{name}</Text>
        <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 21, color: T.mut, marginTop: 1, fontVariant: ['tabular-nums'] }}>{sub}</Text>
      </View>
      {dur ? <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, paddingLeft: 12, fontVariant: ['tabular-nums'] }}>{dur}</Text> : null}
    </Pressable>
  );
}
