import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Planned } from '../src/domain';
import TabBar from './components/TabBar';
import { sample } from './sample';
import Home from './screens/Home';
import Plan from './screens/Plan';
import ProgramEditor from '../src/ui/screens/ProgramEditor';

const soon = () => Alert.alert('Aperçu', 'Cette action sera branchée plus tard.');

function Screens({ now, data }: { now: number; data: ReturnType<typeof sample> }) {
  const ins = useSafeAreaInsets();
  const [planned, setPlanned] = useState(data.planned); // gardé en mémoire seulement
  const [plan, setPlan] = useState<{ editing?: Planned } | null>(null);
  const [programs, setPrograms] = useState(data.programs);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<string>();
  const close = () => { setPlan(null); setSelected(undefined); };
  const without = (l: Planned[]) => planned.filter((p) => !l.some((x) => x.id === p.id));

  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: ins.top }}>
      {creating ? <ProgramEditor bottom={ins.bottom} onClose={() => setCreating(false)} onSave={(p) => { setPrograms([...programs, p]); setSelected(p.id); setCreating(false); }} /> : null}
      {plan ? (
        <View style={{ flex: 1, display: creating ? 'none' : 'flex' }}>
        <Plan
          {...{ now, planned, programs, selected }}
          onNewProgram={() => setCreating(true)}
          editing={plan.editing}
          bottom={ins.bottom}
          onClose={close}
          onSave={(l) => { setPlanned([...without(l), ...l]); close(); }}
          onDelete={(p) => { setPlanned(without([p])); close(); }}
        />
        </View>
      ) : (
        <>
          <Home {...data} {...{ now, planned, programs }} onStart={soon} onOpenSession={soon} onHistory={soon} onOpenPlanned={(editing) => setPlan({ editing })} onPlan={() => setPlan({})} />
          <TabBar tab="home" onTab={soon} onRun={soon} bottom={ins.bottom} />
        </>
      )}
    </View>
  );
}

/** Voir la nouvelle interface sur un téléphone avec des données d'exemple */
export default function Preview({ now, data }: { now?: number; data?: ReturnType<typeof sample> }) {
  const [t] = useState(() => now ?? Date.now());
  const [d] = useState(() => data ?? sample(t));
  return <SafeAreaProvider><Screens now={t} data={d} /></SafeAreaProvider>;
}
