import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { loadAll, saveProgram, useData } from '../data/store';
import { Program } from '../domain';
import { Act } from './components/StepRow';
import ProgramEditor from './screens/ProgramEditor';
import { GUTTER, T } from './theme';

function Screens() {
  const ins = useSafeAreaInsets();
  const { ready, failed } = useData();
  const [creating, setCreating] = useState(false);
  // L'éditeur reste ouvert si l'écriture échoue : rien de saisi n'est perdu
  const save = async (p: Program) => {
    try {
      await saveProgram(p);
      setCreating(false);
    } catch (e) {
      console.warn('Programme non enregistré', e);
      Alert.alert('Programme non enregistré', 'Vérifie qu’il reste de la place sur ton iPhone, puis réessaie.');
    }
  };

  const root = { flex: 1, backgroundColor: T.bg, paddingTop: ins.top } as const;
  if (!ready) return <View style={root} />;
  if (failed)
    return (
      <View style={[root, { justifyContent: 'center', paddingHorizontal: GUTTER }]}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>Tes données n’ont pas pu être lues</Text>
        <Text style={{ fontSize: 16, lineHeight: 23, color: T.mut, marginTop: 6 }}>Rien n’a été effacé. Réessaie, ou ferme puis rouvre l’app.</Text>
        <View style={{ alignSelf: 'flex-start' }}><Act title="Réessayer" color={T.accent} onPress={loadAll} /></View>
      </View>
    );
  if (creating) return <View style={root}><ProgramEditor bottom={ins.bottom} onClose={() => setCreating(false)} onSave={save} /></View>;
  // Provisoire : un simple bouton, en attendant l'accueil et l'écran Programmes
  return (
    <View style={[root, { justifyContent: 'center', paddingHorizontal: GUTTER }]}>
      <Pressable accessibilityRole="button" onPress={() => setCreating(true)} style={({ pressed }) => ({ height: 52, borderRadius: 14, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Créer un programme</Text>
      </Pressable>
    </View>
  );
}

/** Relie les écrans aux données enregistrées */
export default function App() {
  useEffect(() => { loadAll(); }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Screens />
    </SafeAreaProvider>
  );
}
