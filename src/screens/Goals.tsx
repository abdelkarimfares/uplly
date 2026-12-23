import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { Session, fmtKm, fmtPace, parsePace, weekStart } from '../domain/model';
import { exportBackup, restoreBackup, setGoals, setSettings, useData } from '../store';
import { Btn, C, Card, Field, H1, H2, Mut, Progress, attempt, s } from '../ui';

function thresholdPace(x: Session) {
  const w = x.steps.filter((r) => r.kind === 'run' && r.plannedDur >= 300 && r.dist > 300);
  const t = w.reduce((a, r) => a + r.time, 0), d = w.reduce((a, r) => a + r.dist, 0);
  return d ? t / (d / 1000) : undefined;
}

export default function Goals() {
  const { goals, sessions, settings } = useData();
  const [km, setKm] = useState(goals.weeklyKm ? String(goals.weeklyKm) : '');
  const [n, setN] = useState(goals.weeklySessions ? String(goals.weeklySessions) : '');
  const [tp, setTp] = useState(goals.thresholdPace ? fmtPace(goals.thresholdPace) : '');
  const [paste, setPaste] = useState('');

  const wk = sessions.filter((x) => weekStart(x.startedAt) === weekStart(Date.now()));
  const wkKm = wk.reduce((a, x) => a + x.dist, 0) / 1000;
  const recent = sessions.filter((x) => Date.now() - x.startedAt < 42 * 86400000).map((x) => ({ x, p: thresholdPace(x) })).filter((y) => y.p) as { x: Session; p: number }[];
  const best = recent.length ? Math.min(...recent.map((y) => y.p)) : undefined;
  const lastT = recent[0];

  const save = () => {
    attempt(setGoals({ weeklyKm: parseFloat(km.replace(',', '.')) || undefined, weeklySessions: parseInt(n) || undefined, thresholdPace: parsePace(tp) }), () => Alert.alert('Objectifs enregistrés'));
  };

  const exportData = async () => {
    try {
      const backup = await exportBackup();
      const f = new File(Paths.cache, `allure-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`);
      if (f.exists) f.delete();
      f.create();
      f.write(JSON.stringify(backup));
      await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Sauvegarde Allure' });
    } catch (e) {
      Alert.alert('Export impossible', String(e));
    }
  };

  const importData = () => {
    try {
      const d = JSON.parse(paste);
      if (!Array.isArray(d.sessions) || !Array.isArray(d.programs)) throw new Error('format');
      Alert.alert('Remplacer tes données ?', `${d.sessions.length} séances et ${d.programs.length} programmes vont remplacer les données actuelles.`, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Remplacer', style: 'destructive', onPress: () => attempt(restoreBackup(d), () => setPaste('')) },
      ]);
    } catch {
      Alert.alert('Sauvegarde invalide', 'Colle le contenu complet du fichier .json exporté.');
    }
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <H1>Objectifs</H1>

      <Card>
        <H2>Cette semaine</H2>
        {goals.weeklyKm ? (
          <View style={{ marginBottom: 14 }}>
            <View style={[s.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
              <Text style={{ color: C.ink, fontWeight: '700' }}>Distance</Text>
              <Text style={{ color: C.ink }}>{fmtKm(wkKm * 1000)} / {goals.weeklyKm} km</Text>
            </View>
            <Progress value={wkKm / goals.weeklyKm} color={wkKm >= goals.weeklyKm ? C.good : C.accent} />
          </View>
        ) : null}
        {goals.weeklySessions ? (
          <View>
            <View style={[s.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
              <Text style={{ color: C.ink, fontWeight: '700' }}>Séances</Text>
              <Text style={{ color: C.ink }}>{wk.length} / {goals.weeklySessions}</Text>
            </View>
            <Progress value={wk.length / goals.weeklySessions} color={wk.length >= goals.weeklySessions ? C.good : C.accent} />
          </View>
        ) : null}
        {!goals.weeklyKm && !goals.weeklySessions ? <Mut>Fixe un objectif ci-dessous.</Mut> : null}
      </Card>

      {goals.thresholdPace ? (
        <Card>
          <H2>Allure seuil visée : {fmtPace(goals.thresholdPace)} /km</H2>
          {best ? (
            <>
              <Text style={{ color: C.ink, fontSize: 16 }}>
                Meilleure sur 6 semaines : <Text style={{ fontWeight: '800' }}>{fmtPace(best)}</Text>
                {lastT ? `  ·  dernière : ${fmtPace(lastT.p)}` : ''}
              </Text>
              <Mut style={{ marginTop: 4 }}>
                {best <= goals.thresholdPace ? 'Objectif atteint 🎉 Tu peux viser un peu plus vite.' : `Encore ${Math.round(best - goals.thresholdPace)} s/km à gagner.`}
              </Mut>
            </>
          ) : (
            <Mut>Calculée sur les blocs « Course » de 5 min ou plus (ex. Seuil 3 × 8 min).</Mut>
          )}
        </Card>
      ) : null}

      <Card>
        <H2>Modifier</H2>
        <Field label="Kilomètres par semaine" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="20" />
        <Field label="Séances par semaine" value={n} onChangeText={setN} keyboardType="number-pad" placeholder="3" />
        <Field label="Allure seuil visée (min:s /km)" value={tp} onChangeText={setTp} keyboardType="numbers-and-punctuation" placeholder="5:45" />
        <Btn title="Enregistrer les objectifs" onPress={save} />
      </Card>

      <Card>
        <H2>Réglages</H2>
        {[
          ['Annonces vocales', 'voice'],
          ['Alerte d’allure chaque minute', 'paceAlerts'],
        ].map(([l, k]) => (
          <View key={k} style={[s.row, { justifyContent: 'space-between', minHeight: 48 }]}>
            <Text style={{ color: C.ink, fontSize: 16 }}>{l}</Text>
            <Switch value={settings[k as 'voice']} onValueChange={(v) => attempt(setSettings({ ...settings, [k]: v }))} trackColor={{ true: C.accent }} />
          </View>
        ))}
      </Card>

      <Card>
        <H2>Sauvegarde</H2>
        <Mut style={{ marginBottom: 10 }}>Tes données restent sur ton iPhone. Exporte-les de temps en temps (Fichiers, mail…), surtout avant de réinstaller l’app.</Mut>
        <Btn title="Exporter mes données" kind="dark" onPress={exportData} />
        <View style={{ height: 14 }} />
        <Field label="Restaurer : colle le contenu du fichier .json" value={paste} onChangeText={setPaste} multiline style={{ minHeight: 70, paddingTop: 10 }} />
        <Btn title="Restaurer" kind="ghost" onPress={importData} />
      </Card>
    </ScrollView>
  );
}
