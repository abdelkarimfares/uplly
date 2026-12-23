import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Program, Session } from './src/domain/model';
import Editor from './src/screens/Editor';
import Goals from './src/screens/Goals';
import History from './src/screens/History';
import Programs from './src/screens/Programs';
import Report from './src/screens/Report';
import Run from './src/screens/Run';
import { loadAll, useData } from './src/store';
import { ensureGps, getRun, requestPermissions, restore, start, subscribe } from './src/tracker';
import { Btn, C, H1, Mut } from './src/ui';

type Tab = 'prog' | 'hist' | 'goals';
const TABS: [Tab, string][] = [['prog', 'Programmes'], ['hist', 'Historique'], ['goals', 'Objectifs']];

function Main() {
  const ins = useSafeAreaInsets();
  const { ready } = useData();
  const [tab, setTab] = useState<Tab>('prog');
  const [edit, setEdit] = useState<Program | null | undefined>(undefined);
  const [report, setReport] = useState<Session | null>(null);
  const [running, setRunning] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      await loadAll();
      if (await restore()) ensureGps();
    } catch (e) {
      setLoadError(String(e));
    }
  };

  useEffect(() => {
    const unsubscribe = subscribe(() => setRunning(!!getRun()));
    load();
    return unsubscribe;
  }, []);

  const go = async (p: Program | null) => {
    const perm = await requestPermissions();
    if (perm === 'denied') {
      Alert.alert('Position refusée', 'Autorise la position pour Allure dans Réglages pour mesurer ta course.', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Ouvrir Réglages', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const launch = async () => {
      try {
        await start(p);
      } catch (e) {
        Alert.alert('Démarrage impossible', String(e));
      }
    };
    if (perm === 'foreground')
      Alert.alert(
        'Écran verrouillé',
        'Pour suivre ta course téléphone verrouillé, choisis « Toujours » dans Réglages › Allure › Position. Sinon, garde l’app ouverte.',
        [
          { text: 'Ouvrir Réglages', onPress: () => Linking.openSettings() },
          { text: 'Démarrer quand même', onPress: launch },
        ],
      );
    else launch();
  };

  if (loadError)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 24, paddingHorizontal: 18 }}>
        <H1>Données indisponibles</H1>
        <Mut style={{ marginBottom: 16 }}>Tes données n’ont pas pu être lues. Rien n’a été effacé. {loadError}</Mut>
        <Btn title="Réessayer" onPress={load} />
      </View>
    );
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  if (running)
    return (
      <Run
        onDone={(sess) => {
          setRunning(false);
          if (sess) {
            setTab('hist');
            setReport(sess);
          }
        }}
      />
    );

  let body: React.ReactNode;
  if (edit !== undefined) body = <Editor program={edit} onClose={() => setEdit(undefined)} />;
  else if (report) body = <Report session={report} onClose={() => setReport(null)} />;
  else if (tab === 'prog') body = <Programs onStart={go} onEdit={(p) => setEdit(p)} />;
  else if (tab === 'hist') body = <History onOpen={setReport} />;
  else body = <Goals />;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>{body}</View>
      {edit === undefined ? (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: '#fff', paddingBottom: ins.bottom }}>
          {TABS.map(([k, l]) => (
            <Pressable key={k} onPress={() => { setReport(null); setTab(k); }} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}>
              <View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: tab === k ? C.accent : 'transparent', marginBottom: 6 }} />
              <Text style={{ fontSize: 15, fontWeight: tab === k ? '800' : '500', color: tab === k ? C.ink : C.mut }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}
