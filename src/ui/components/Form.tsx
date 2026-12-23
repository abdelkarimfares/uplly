// Petits champs partagés par les écrans de saisie
import React, { useState } from 'react';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';
import { T } from '../theme';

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

export function Input({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={{ fontSize: 14, color: T.mut, marginBottom: 6 }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={T.mut}
        {...p}
        style={[{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: T.line, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16, color: T.ink }, p.multiline && { paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' }, p.style]}
      />
    </View>
  );
}

/** Valeur en secondes : boutons − et +, ou saisie directe (8 ou 8:00) */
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
    <View style={{ flexGrow: 1, flexBasis: 136 }}>
      <Text style={{ fontSize: 14, color: T.mut, marginBottom: 6 }}>{label}</Text>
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
