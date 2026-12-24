// Petits champs partagés par les écrans de saisie
import React, { useState } from 'react';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';
import { GUTTER, T } from '../theme';

export const Title = ({ children }: { children: string }) => <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, marginTop: 24, marginBottom: 10 }}>{children}</Text>;

export function Choices<V extends string | number>({ items, value, onChange, bg = T.band }: { items: [V, string][]; value: V; onChange: (v: V) => void; bg?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map(([v, l]) => {
        const on = v === value;
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(v)} style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.ink : bg }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: on ? '#fff' : T.ink }}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** `label` est toujours lu par VoiceOver ; `bare` ne l'affiche pas, le texte d'attente suffit */
export function Input({ label, bare, ...p }: TextInputProps & { label: string; bare?: boolean }) {
  return (
    <View style={{ marginTop: bare ? 0 : 14 }}>
      {bare ? null : <Text style={{ fontSize: 14, color: T.mut, marginBottom: 6 }}>{label}</Text>}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={T.mut}
        {...p}
        style={[{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: T.line, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16, color: T.ink }, p.multiline && { paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' }, p.style]}
      />
    </View>
  );
}

/** Croix ronde pour fermer un écran de saisie ou un panneau, en haut à droite */
export const Close = ({ onPress, label = 'Annuler' }: { onPress: () => void; label?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: T.band, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    {['45deg', '-45deg'].map((rotate) => <View key={rotate} style={{ position: 'absolute', width: 18, height: 2.4, borderRadius: 2, backgroundColor: T.ink, transform: [{ rotate }] }} />)}
  </Pressable>
);

/** Le bouton rouge du bas d'un écran de saisie, avec la phrase qui résume ou dit ce qui manque */
export const Footer = ({ info, alert, title, disabled = false, bottom, onPress }: { info: string; alert?: boolean; title: string; disabled?: boolean; bottom: number; onPress: () => void }) => (
  <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderTopColor: T.line }}>
    <Text style={{ fontSize: 15, color: alert ? T.accent : T.ink, marginBottom: 10, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{info}</Text>
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: disabled ? T.line : T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
    >
      <Text style={{ fontSize: 17, fontWeight: '700', color: disabled ? T.mut : '#fff' }}>{title}</Text>
    </Pressable>
  </View>
);

/** Valeur chiffrée : boutons − et +, ou saisie directe. `label` est lu par VoiceOver, pas affiché */
export function Stepper({ label, value, step, min, max, format, parse, onChange }: {
  label: string; value: number; step: (v: number) => number; min: number; max: number; format: (v: number) => string; parse: (t: string) => number | undefined; onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const move = (dir: 1 | -1) => {
    const s = step(dir === 1 ? value : value - 1);
    setDraft(null);
    onChange(Math.min(max, Math.max(min, dir === 1 ? Math.floor(value / s) * s + s : Math.ceil(value / s) * s - s)));
  };
  const btn = (dir: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${dir === 1 ? 'plus' : 'moins'}`} onPress={() => move(dir)} style={({ pressed }) => ({ width: 44, height: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontSize: 22, fontWeight: '600', color: T.ink }}>{dir === 1 ? '+' : '−'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: T.line, backgroundColor: '#fff' }}>
        {btn(-1)}
        <TextInput
          accessibilityLabel={label}
          value={draft ?? format(value)}
          selectTextOnFocus
          keyboardType="numbers-and-punctuation"
          onChangeText={(t) => { setDraft(t); const v = parse(t); if (v && v >= min && v <= max) onChange(Math.round(v)); }}
          onBlur={() => setDraft(null)}
          style={{ flex: 1, minWidth: 0, height: 48, padding: 0, textAlign: 'center', fontSize: 18, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}
        />
        {btn(1)}
      </View>
    </View>
  );
}
