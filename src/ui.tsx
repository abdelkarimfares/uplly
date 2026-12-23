import React from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

export const C = {
  bg: '#F3EFE9',
  card: '#FFFFFF',
  ink: '#1B1816',
  mut: '#6C645C',
  line: '#DDD5CB',
  accent: '#C4321F',
  good: '#2F8A7E',
  warn: '#D98419',
  slow: '#2B6CB0',
};

export const verdictColor = (v: 'in' | 'fast' | 'slow' | null) => (v === 'in' ? C.good : v === 'fast' ? C.accent : v === 'slow' ? C.slow : C.mut);
export const verdictText = (v: 'in' | 'fast' | 'slow' | null) => (v === 'in' ? 'Dans la cible' : v === 'fast' ? 'Trop rapide' : v === 'slow' ? 'Trop lent' : '');

// Lance une écriture et prévient l'utilisateur si elle échoue
export function attempt<T>(action: Promise<T>, onDone?: (result: T) => void) {
  action.then(onDone, (e) => Alert.alert('Enregistrement impossible', String(e)));
}

export function Btn({ title, onPress, kind = 'primary', style, small, color }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'dark' | 'danger'; style?: ViewStyle; small?: boolean; color?: string }) {
  const bg = kind === 'primary' ? C.accent : kind === 'dark' ? C.ink : kind === 'danger' ? '#fff' : 'transparent';
  const fg = color ?? (kind === 'ghost' ? C.ink : kind === 'danger' ? C.accent : '#fff');
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        { backgroundColor: bg, minHeight: small ? 40 : 50, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 },
        kind === 'ghost' && { borderWidth: 1, borderColor: C.line },
        kind === 'danger' && { borderWidth: 1, borderColor: C.accent },
        style,
      ]}
    >
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 15 : 17 }}>{title}</Text>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;

export const H1 = ({ children }: { children: React.ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: React.ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const Mut = ({ children, style }: { children: React.ReactNode; style?: object }) => <Text style={[s.mut, style]}>{children}</Text>;

export function Field(props: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{props.label}</Text>
      <TextInput placeholderTextColor="#A59C92" {...props} style={[s.input, props.style]} />
    </View>
  );
}

export function Progress({ value, color = C.accent }: { value: number; color?: string }) {
  return (
    <View style={{ height: 10, backgroundColor: '#E9E2D8', borderRadius: 5, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.mut}>{label}</Text>
      <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] }}>{value}</Text>
      {sub ? <Text style={[s.mut, { fontSize: 13 }]}>{sub}</Text> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.line, marginBottom: 12 },
  h1: { fontSize: 30, fontWeight: '800', color: C.ink, marginBottom: 12 },
  h2: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 8 },
  mut: { color: C.mut, fontSize: 15 },
  label: { color: C.mut, fontSize: 14, marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
});
