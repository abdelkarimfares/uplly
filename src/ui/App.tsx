import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadAll } from '../data/store';

/** Point de départ de la nouvelle app. Les écrans viendront dans src/ui/screens. */
export default function App() {
  useEffect(() => { loadAll(); }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <Text style={{ fontSize: 34, fontWeight: '800', letterSpacing: -1, color: '#C4321F' }}>Uplly</Text>
      </View>
    </SafeAreaProvider>
  );
}
