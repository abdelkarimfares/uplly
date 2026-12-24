import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteProgram, loadAll, saveProgram, useData } from '../data/store';
import { Program, RecordedSession } from '../domain';
import * as tracker from '../services/tracker';
import { Act } from './components/StepRow';
import TabBar, { Tab } from './components/TabBar';
import ProgramEditor from './screens/ProgramEditor';
import Programs from './screens/Programs';
import Run from './screens/Run';
import RunSummary from './screens/RunSummary';
import Seance, { GpsFix } from './screens/Seance';
import { GUTTER, T } from './theme';

let lockWarned = false;

function Screens() {
  const ins = useSafeAreaInsets();
  const { programs, sessions, ready, failed } = useData();
  const [editor, setEditor] = useState<{ program?: Program } | null>(null);
  const [tab, setTab] = useState<Tab>('prog'); // l'accueil est encore vide
  const run = useRun();
  const gps = useGpsFix(ready && tab === 'run' && !run);
  const [summary, setSummary] = useState<RecordedSession | null>(null);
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

  const go = async (p: Program | null) => {
    const launch = async (withGps = true) => {
      try {
        await tracker.start(p, withGps);
      } catch (e) {
        console.warn('Course non démarrée', e);
        Alert.alert('La course n’a pas démarré', 'Vérifie que la position est activée et qu’il reste de la place sur ton iPhone, puis réessaie.');
      }
    };
    const perm = await tracker.requestPermissions().catch(() => 'denied' as const);
    if (perm === 'denied') return launch(false); // l'écran a déjà dit qu'il n'y aurait que le temps
    if (perm === 'always' || lockWarned) return launch();
    lockWarned = true; // une fois par lancement de l'app
    Alert.alert('Écran verrouillé', 'Pour suivre ta course téléphone verrouillé, choisis « Toujours » dans Réglages, Uplly, Position. Sinon, garde l’app ouverte.', [
      { text: 'Ouvrir Réglages', onPress: () => Linking.openSettings() },
      { text: 'Démarrer quand même', onPress: () => launch() },
    ]);
  };
  const end = () => {
    tracker.pause();
    setSummary(tracker.preview());
  };
  // La course reste en pause si l'écriture échoue : rien n'est perdu
  const finish = async (save: boolean) => {
    try {
      await tracker.finish(save);
      setSummary(null);
    } catch (e) {
      console.warn('Course non enregistrée', e);
      Alert.alert(save ? 'Course non enregistrée' : 'Course non supprimée', 'Vérifie qu’il reste de la place sur ton iPhone, puis réessaie.');
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {/* La liste reste en place sous l'éditeur : on la retrouve à la même position */}
      <View style={root} accessibilityElementsHidden={!!editor} importantForAccessibility={editor ? 'no-hide-descendants' : 'auto'}>
        {tab === 'home' ? <Blank title="Accueil" /> : null}
        {tab === 'run' ? <Seance programs={programs} gps={gps} onStart={go} onNewProgram={() => setEditor({})} onOpenSettings={() => Linking.openSettings()} /> : null}
        {/* Cachée plutôt que démontée : la liste garde sa position d'un onglet à l'autre */}
        <View style={{ flex: 1, display: tab === 'prog' ? 'flex' : 'none' }}>
          <Programs {...{ programs, sessions }} bottom={ins.bottom} onEdit={(program) => setEditor({ program })} onNew={() => setEditor({})} />
        </View>
        <TabBar tab={tab} onTab={setTab} bottom={ins.bottom} />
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
      {/* La course recouvre tout, barre du bas comprise */}
      {run ? (
        <View style={[StyleSheet.absoluteFill, root]}>
          {summary ? (
            <RunSummary session={summary} bottom={ins.bottom} onBack={() => setSummary(null)} onSave={() => finish(true)} onDelete={() => finish(false)} />
          ) : (
            <Run
              run={run.state} now={run.now} bottom={ins.bottom}
              onLap={tracker.lap} onPause={tracker.pause} onResume={tracker.resume} onSkip={tracker.skip} onEnd={end}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

/** La course en cours, redessinée deux fois par seconde. Reprend celle que la fermeture de l'app a interrompue. */
function useRun() {
  const [now, setNow] = useState(Date.now);
  const [state, setState] = useState(tracker.getRun);
  useEffect(() => {
    tracker.restore().then((r) => { if (r) tracker.ensureGps(); }).catch((e) => console.warn('Course non restaurée', e));
    return tracker.subscribe(() => { setState(tracker.getRun()); setNow(Date.now()); });
  }, []);
  useEffect(() => {
    if (!state) return;
    const iv = setInterval(() => { tracker.tick(); setNow(Date.now()); }, 500);
    return () => clearInterval(iv);
  }, [state]);
  return state ? { state, now } : null;
}

/** Précision du GPS avant le départ, tant que l'onglet Séance est affiché. Revérifiée au retour des Réglages. */
function useGpsFix(on: boolean): GpsFix {
  const [fix, setFix] = useState<GpsFix>('searching');
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!on || !active) return;
    let stop: (() => void) | null = null;
    let gone = false;
    tracker.watchFix((a) => setFix(a ?? 'searching'))
      .then((s) => {
        if (gone) s?.();
        else if (s) { stop = s; setFix((f) => (f === 'denied' ? 'searching' : f)); } // autorisée entre-temps
        else setFix('denied');
      })
      .catch(() => setFix('denied'));
    return () => { gone = true; stop?.(); };
  }, [on, active]);
  return fix;
}

/** Écran pas encore construit : son titre seulement */
const Blank = ({ title }: { title: string }) => (
  <View style={{ flex: 1, paddingHorizontal: GUTTER, paddingTop: 6 }}>
    <Text accessibilityRole="header" style={{ fontSize: 27, lineHeight: 44, fontWeight: '800', letterSpacing: -0.5, color: T.ink }}>{title}</Text>
  </View>
);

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
