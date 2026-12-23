import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteProgram, loadAll, saveProgram, useData } from '../data/store';
import { Program } from '../domain';
import { Act } from './components/StepRow';
import ProgramEditor from './screens/ProgramEditor';
import Programs from './screens/Programs';
import { GUTTER, T } from './theme';

function Screens() {
  const ins = useSafeAreaInsets();
  const { programs, sessions, ready, failed } = useData();
  const [editor, setEditor] = useState<{ program?: Program } | null>(null);
  const close = () => setEditor(null);
  // L'éditeur reste ouvert si l'écriture échoue : rien de saisi n'est perdu
  const closeAfter = async (write: Promise<void>, title: string) => {
    try {
      await write;
      close();
    } catch (e) {
      console.warn(title, e);
      Alert.alert(title, 'Vérifie qu’il reste de la place sur ton iPhone, puis réessaie.');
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
  return (
    <View style={{ flex: 1 }}>
      {/* La liste reste en place sous l'éditeur : on la retrouve à la même position */}
      <View style={root} accessibilityElementsHidden={!!editor} importantForAccessibility={editor ? 'no-hide-descendants' : 'auto'}>
        <Programs {...{ programs, sessions }} bottom={ins.bottom} onEdit={(program) => setEditor({ program })} onNew={() => setEditor({})} />
      </View>
      {editor ? (
        <View style={[StyleSheet.absoluteFill, root]}>
          <ProgramEditor
            program={editor.program} bottom={ins.bottom} onClose={close}
            onSave={(p) => closeAfter(saveProgram(p), 'Programme non enregistré')}
            onDelete={(p) => closeAfter(deleteProgram(p.id), 'Programme non supprimé')}
          />
        </View>
      ) : null}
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
