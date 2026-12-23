import React from 'react';
import { Alert, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import TabBar from './components/TabBar';
import { sample } from './sample';
import Home from './screens/Home';

const soon = () => Alert.alert('Aperçu', 'Cette action sera branchée plus tard.');

function Screen() {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: ins.top }}>
      <Home {...sample(Date.now())} onStart={soon} onOpenSession={soon} onOpenPlanned={soon} onPlan={soon} onHistory={soon} />
      <TabBar tab="home" onTab={soon} onRun={soon} bottom={ins.bottom} />
    </View>
  );
}

/** Voir la nouvelle interface sur un téléphone avec des données d'exemple */
export default function Preview() {
  return <SafeAreaProvider><Screen /></SafeAreaProvider>;
}
