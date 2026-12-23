import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteProgram, loadAll, saveProgram, useData } from '../data/store';
import { Program } from '../domain';
import { Act } from './components/StepRow';
import ProgramEditor from './screens/ProgramEditor';
import Programs from './screens/Programs';
import { GUTTER, T } from './theme';

function Screens() {
  const ins = useSafeAreaInsets();
  const { programs, ready, failed } = useData();
  const [editor, setEditor] = useState<{ program?: Program } | null>(null);
  const close = () => setEditor(null);
  // L'éditeur reste ouvert si l'écriture échoue : rien de saisi n'est perdu
  const closeIf = async (written: Promise<boolean>, title: string) => {
    if (await written) close();
    else Alert.alert(title, 'Vérifie qu’il reste de la place sur ton iPhone, puis réessaie.');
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
    <View style={root}>
      {editor ? (
        <ProgramEditor
          program={editor.program} bottom={ins.bottom} onClose={close}
          onSave={(p) => closeIf(saveProgram(p), 'Programme non enregistré')}
          onDelete={(p) => closeIf(deleteProgram(p.id), 'Programme non supprimé')}
        />
      ) : null}
      {/* Gardée derrière l'éditeur pour retrouver la même position dans la liste */}
      <View style={{ flex: 1, display: editor ? 'none' : 'flex' }}>
        <Programs programs={programs} bottom={ins.bottom} onOpen={(program) => setEditor({ program })} onNew={() => setEditor({})} />
      </View>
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
