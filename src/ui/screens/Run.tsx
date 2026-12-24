import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { FlatStep, Run as RunState, fmtDist, fmtDur, fmtKm, fmtPace, liveLaps, pace, paceGauge, planProgress, sizeText, stepInfo, stepTitle, targetText } from '../../domain';
import Profile from '../components/Profile';
import RunMap from '../components/RunMap';
import { Controls, GpsBadge, LapHead, LapRow, Round, Stat } from '../components/RunParts';
import { GUTTER, KIND_COLOR, T } from '../theme';

export type RunProps = {
  run: RunState;
  now: number;
  bottom: number;
  onLap: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onEnd: () => void;
};

const VERDICT = { in: 'Dans l’allure', fast: 'Trop rapide, relâche', slow: 'Un peu lent' } as const;

/** Course en cours, libre ou guidée par un programme. L'écran reste allumé. */
export default function Run(p: RunProps) {
  useKeepAwake();
  const { run: r } = p;
  // Une vibration à chaque nouvelle étape
  const step = useRef(r.stepIdx);
  useEffect(() => {
    if (r.stepIdx !== step.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    step.current = r.stepIdx;
  }, [r.stepIdx]);

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: GUTTER, gap: 12 }}>
        <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 18, fontWeight: '800', color: T.ink }}>{r.programName}</Text>
        <GpsBadge accuracy={r.accuracy} />
      </View>
      {r.steps.length ? <Guided {...p} /> : <Free {...p} />}
    </View>
  );
}

function Free({ run: r, now, bottom, onLap, onPause, onResume, onEnd }: RunProps) {
  const i = stepInfo(r, now);
  const laps = liveLaps(r, now);
  const paused = !!r.pausedAt;
  const lap = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onLap(); };
  return (
    <>
      <RunMap live track={r.track} height={190} radius={0} />
      <View style={{ paddingTop: 12 }}>
        <Text style={{ fontSize: 15, color: T.mut, textAlign: 'center' }}>{paused ? 'En pause' : 'Temps'}</Text>
        <Big color={paused ? T.mut : T.ink}>{fmtDur(i.sec)}</Big>
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: GUTTER, marginTop: 8 }}>
        <Stat value={fmtKm(r.dist)} unit="km" label="Distance" />
        <Stat divider value={fmtPace(pace({ time: i.sec, dist: r.dist }))} label="Allure moyenne" />
        <Stat divider value={paused ? '–:––' : i.paceTxt} label="Allure actuelle" />
      </View>
      <View style={{ height: 8, backgroundColor: T.band, marginTop: 14 }} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 12 }}>
        <LapHead />
        <LapRow n={laps.current.n} lap={laps.current} current />
        {laps.done.map((l) => <LapRow key={l.n} n={l.n} lap={l} best={l.best} />)}
      </ScrollView>
      <Controls bottom={bottom}>
        {paused
          ? <><Round icon="stop" label="Terminer" dark onPress={onEnd} /><Round icon="play" label="Reprendre" main onPress={onResume} /></>
          : <><Round icon="lap" label="Tour" onPress={lap} /><Round icon="pause" label="Pause" main onPress={onPause} /></>}
      </Controls>
    </>
  );
}

function Guided({ run: r, now, bottom, onPause, onResume, onSkip, onEnd }: RunProps) {
  const i = stepInfo(r, now);
  const plan = planProgress(r, now);
  const paused = !!r.pausedAt;
  const done = !i.s;
  const gauge = i.s ? paceGauge(i.pace, i.s) : null;
  return (
    <>
      <View accessible accessibilityLabel={done ? 'Programme terminé' : `Étape ${r.stepIdx + 1} sur ${r.steps.length}`} style={{ paddingHorizontal: GUTTER, marginTop: 6 }}>
        <Profile steps={r.steps} current={r.stepIdx} height={26} />
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: GUTTER, marginTop: 8 }}>
        <Text style={{ flex: 1, fontSize: 13, color: T.mut, fontVariant: ['tabular-nums'] }}>{fmtDur(plan.sec)} écoulées</Text>
        <Text style={{ fontSize: 13, color: T.mut, fontVariant: ['tabular-nums'] }}>{done ? 'Programme fini' : `≈ ${Math.ceil(plan.left / 60)} min restantes`}</Text>
      </View>

      <View style={{ marginHorizontal: GUTTER, marginTop: 16, borderRadius: 16, backgroundColor: T.band, padding: 16 }}>
        {i.s ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: KIND_COLOR[i.s.kind] }} />
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 18, fontWeight: '800', color: T.ink }}>{stepTitle(i.s)}</Text>
              <Text style={{ fontSize: 15, fontWeight: '600', color: T.mut, fontVariant: ['tabular-nums'] }}>{sizeText(i.s)}</Text>
            </View>
            <Big color={paused ? T.mut : T.ink}>{paused ? 'Pause' : i.leftM !== undefined ? fmtDist(i.leftM) : fmtDur(i.left)}</Big>
            <Text style={{ fontSize: 15, color: T.mut, textAlign: 'center' }}>{paused ? `${i.leftM !== undefined ? fmtDist(i.leftM) : fmtDur(i.left)} restantes dans l’étape` : 'restantes dans l’étape'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 12 }}>
              <Text style={{ flex: 1, fontSize: 15, color: T.mut, fontVariant: ['tabular-nums'] }}>{gauge ? `Cible ${targetText(i.s)}` : targetText(i.s) || 'Allure libre'}</Text>
              <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink, fontVariant: ['tabular-nums'] }}>{i.paceTxt}<Text style={{ fontSize: 15, fontWeight: '400' }}> /km</Text></Text>
            </View>
            {gauge ? (
              <>
                <View accessible={false} style={{ height: 10, borderRadius: 5, backgroundColor: '#fff', marginTop: 10 }}>
                  <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${gauge.from * 100}%`, width: `${(gauge.to - gauge.from) * 100}%`, borderRadius: 5, backgroundColor: T.accentSoft }} />
                  {gauge.me !== undefined ? <View style={{ position: 'absolute', top: -5, width: 4, height: 20, marginLeft: -2, borderRadius: 2, left: `${gauge.me * 100}%`, backgroundColor: T.ink }} /> : null}
                </View>
                <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, fontWeight: '700', color: T.ink, marginTop: 10 }}>{gauge.verdict ? VERDICT[gauge.verdict] : 'Allure en cours de mesure'}</Text>
              </>
            ) : null}
          </>
        ) : (
          <>
            <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink }}>Programme terminé</Text>
            <Text style={{ fontSize: 16, lineHeight: 23, color: T.ink, marginTop: 4 }}>Bravo. Continue à ton rythme ou termine la séance pour l’enregistrer.</Text>
          </>
        )}
      </View>

      <View style={{ flexDirection: 'row', paddingHorizontal: GUTTER, marginTop: 16 }}>
        <Stat value={fmtKm(r.dist)} unit="km" label="Distance" />
        <Stat divider value={fmtPace(pace({ time: i.sec, dist: r.dist }))} label="Allure moyenne" />
      </View>
      <View style={{ height: 8, backgroundColor: T.band, marginTop: 14 }} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 12 }}>
        {r.steps.length > r.stepIdx + 1 ? (
          <>
            <Text style={{ fontSize: 15, color: T.mut, marginBottom: 4 }}>Ensuite</Text>
            {r.steps.slice(r.stepIdx + 1, r.stepIdx + 6).map((s, k) => <Next key={r.stepIdx + 1 + k} step={s} />)}
          </>
        ) : !done ? <Text style={{ fontSize: 15, color: T.mut }}>Dernière étape</Text> : null}
      </ScrollView>
      <Controls bottom={bottom}>
        {paused
          ? <><Round icon="stop" label="Terminer" dark onPress={onEnd} /><Round icon="play" label="Reprendre" main onPress={onResume} /></>
          : done
            ? <><Round icon="stop" label="Terminer" dark onPress={onEnd} /><Round icon="pause" label="Pause" main onPress={onPause} /></>
            : <><Round icon="skip" label="Étape suivante" onPress={onSkip} /><Round icon="pause" label="Pause" main onPress={onPause} /></>}
      </Controls>
    </>
  );
}

const Next = ({ step: s }: { step: FlatStep }) => {
  const t = targetText(s);
  return (
    <View accessible accessibilityLabel={`${stepTitle(s)}, ${sizeText(s)}${t ? `, ${t}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 12 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: KIND_COLOR[s.kind] }} />
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, color: T.ink }}>
        <Text style={{ fontWeight: '700' }}>{stepTitle(s)}</Text>
        {t ? <Text style={{ color: T.mut, fontVariant: ['tabular-nums'] }}> {t}</Text> : null}
      </Text>
      <Text style={{ fontSize: 16, fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] }}>{sizeText(s)}</Text>
    </View>
  );
};

const Big = ({ children, color }: { children: string; color: string }) => (
  <Text accessibilityRole="timer" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 72, lineHeight: 80, fontWeight: '800', letterSpacing: -2, textAlign: 'center', color, fontVariant: ['tabular-nums'] }}>
    {children}
  </Text>
);
