import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, dayStart, longDate, sameDay } from '../../src/domain';
import { T } from '../../src/ui/theme';

const HEAD = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const monthStart = (t: number, n = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };

/** Mois à toucher. Point rouge = séance déjà prévue. Les jours passés sont inactifs. */
export default function MonthGrid({ now, value, planned, onChange }: { now: number; value: number; planned: number[]; onChange: (day: number) => void }) {
  const [month, setMonth] = useState(monthStart(value));
  const first = (new Date(month).getDay() + 6) % 7; // lundi = 0
  const count = Math.round((monthStart(month, 1) - month) / 86400000);
  const cells = Array.from({ length: Math.ceil((first + count) / 7) * 7 }, (_, i) => (i < first || i >= first + count ? null : addDays(month, i - first)));
  // Les semaines entièrement passées ne servent à rien ici
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7)).filter((l) => l.some((d) => d !== null && d >= dayStart(now)));
  const label = new Date(month).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const atStart = month <= monthStart(now);

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: T.ink }}>{label[0].toUpperCase() + label.slice(1)}</Text>
        <Arrow dir={-1} label="Mois précédent" disabled={atStart} onPress={() => setMonth(monthStart(month, -1))} />
        <Arrow dir={1} label="Mois suivant" onPress={() => setMonth(monthStart(month, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {HEAD.map((h, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 13, color: T.mut }}>{h}</Text>)}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((day, i) => {
            if (day === null) return <View key={i} style={{ flex: 1 }} />;
            const past = day < dayStart(now), on = sameDay(day, value), today = sameDay(day, now);
            const busy = planned.some((p) => sameDay(p, day));
            return (
              <Pressable
                key={i}
                disabled={past}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: past }}
                accessibilityLabel={longDate(day) + (busy ? ', séance déjà prévue' : '')}
                onPress={() => onChange(day)}
                style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? T.accent : 'transparent', borderWidth: today && !on ? 1.5 : 0, borderColor: T.ink }}>
                  <Text style={{ fontSize: 16, fontWeight: on || today ? '800' : '500', color: on ? '#fff' : past ? '#A3A9AE' : T.ink, fontVariant: ['tabular-nums'] }}>{new Date(day).getDate()}</Text>
                  {busy ? <View style={{ position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: on ? '#fff' : T.accent }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Arrow({ dir, label, disabled, onPress }: { dir: 1 | -1; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : 1 }}>
      <View style={{ width: 10, height: 10, borderTopWidth: 2.5, borderRightWidth: 2.5, borderColor: T.ink, transform: [{ rotate: dir === 1 ? '45deg' : '-135deg' }] }} />
    </Pressable>
  );
}
