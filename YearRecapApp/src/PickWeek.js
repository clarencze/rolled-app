// Pick any week from a calendar, and it becomes a roll.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { countDays, monthRange, weeksIn } from './calendar';
import { BODY, BODY_BOLD, CREAM, Glass, HEAVY, Icon, INK } from './parts';
import { MONTHS, plural } from './story';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const YELLOW = '#ffd84a';
// The first month to show: the one before the weeks that are on the shelf anyway.
const START = 35 * 864e5;

function lineFor(week, there) {
  if (!week) return 'Tap any day to pick its week.';
  if (week.why === 'busy') return 'This week is not over yet. It gets its own roll on Sunday at 6 PM.';
  if (week.why === 'few') return week.count ? `Only ${plural(week.count, 'photo')} that week. A roll needs at least 3.` : 'No photos that week. Try another one.';
  if (week.why) return 'This week cannot be a roll.';
  return `${week.title}, ${plural(week.count, 'photo')}.${there ? ' This one is already on your list.' : ''}`;
}

export default function PickWeek({ items, now, ready, picked, k, onPick, onRemove, onClose }) {
  const days = useMemo(() => countDays(items), [items]);
  const [first, last] = useMemo(() => monthRange(items, now), [items, now]);
  const [month, setMonth] = useState(() => { const d = new Date(now - START); return Math.max(first, d.getFullYear() * 12 + d.getMonth()); });
  const [key, setKey] = useState(null);
  const weeks = useMemo(() => weeksIn(month, days, now), [month, days, now]);
  const week = weeks.find((x) => x.key === key);
  const there = ready.some((r) => r.key === key);
  const mine = there && picked.includes(key);
  const size = (n) => Math.max(44, n * k);
  const go = (by) => { setMonth(month + by); setKey(null); };
  const arrow = (by, name, label) => {
    const off = by < 0 ? month <= first : month >= last;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={() => go(by)} style={({ pressed }) => [s.middle, { width: size(48), height: size(48), opacity: off ? 0.25 : pressed ? 0.6 : 1 }]}>
        <Icon name={name} size={22 * k} />
      </Pressable>
    );
  };
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, s.shade]} />
      <Glass strong radius={26 * k} style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: 26 * k, padding: 18 * k }}>
        <View style={[StyleSheet.absoluteFill, s.dark, { borderRadius: 26 * k }]} />
        <View style={[s.row, { minHeight: size(44), paddingRight: 48 * k }]}><Text accessibilityRole="header" style={[s.title, { fontSize: 25 * k, lineHeight: 34 * k }]}>Pick a week</Text></View>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          {arrow(-1, 'left', 'Month before')}
          <Text accessibilityLiveRegion="polite" style={[s.bold, { fontSize: 19 * k, lineHeight: 25 * k }]}>{`${MONTHS[month % 12]} ${Math.floor(month / 12)}`}</Text>
          {arrow(1, 'right', 'Next month')}
        </View>
        <View style={s.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{LETTERS.map((l, i) => <Text key={i} style={[s.cell, s.text, { fontSize: 14 * k, lineHeight: 20 * k }]}>{l}</Text>)}</View>
        {/* Always room for six weeks, so the arrows stay where they are. */}
        <View style={{ height: 6 * size(44) }}>
          {weeks.map((x) => {
            const on = x.key === key;
            const color = on ? INK : CREAM;
            return (
              <Pressable
                key={x.key} accessibilityRole="button" accessibilityLabel={`${x.title}, ${plural(x.count, 'photo')}`} accessibilityState={{ selected: on, disabled: x.why === 'later' }} disabled={x.why === 'later'} onPress={() => setKey(x.key)}
                style={({ pressed }) => [s.row, { height: size(44), borderRadius: 22 * k, backgroundColor: on ? CREAM : pressed ? 'rgba(255,245,228,0.16)' : 'transparent', opacity: x.why === 'later' ? 0.35 : 1 }]}
              >
                {x.cells.map((c, i) => (
                  <View key={i} style={s.cell}>
                    <Text style={[s.bold, { fontSize: 17 * k, lineHeight: 22 * k, color, textAlign: 'center', opacity: c.here ? 1 : 0.5 }]}>{c.day}</Text>
                    <View style={{ alignSelf: 'center', width: 5 * k, height: 5 * k, borderRadius: 3 * k, backgroundColor: c.count ? (on ? INK : YELLOW) : 'transparent' }} />
                  </View>
                ))}
              </Pressable>
            );
          })}
        </View>
        <Text accessibilityLiveRegion="polite" style={[s.text, { fontSize: 16 * k, lineHeight: 21 * k, minHeight: 42 * k, marginTop: 8 * k, marginBottom: 10 * k }]}>{lineFor(week, there)}</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !week || !!week.why }} disabled={!week || !!week.why} onPress={() => onPick(key)} style={({ pressed }) => [s.main, { height: size(54), borderRadius: 28 * k, opacity: !week || week.why ? 0.4 : pressed ? 0.8 : 1 }]}>
          <Text style={[s.mainText, { fontSize: 23 * k, lineHeight: 32 * k }]}>{there ? 'Open this roll' : 'Make this roll'}</Text>
        </Pressable>
        {mine && <Pressable accessibilityRole="button" onPress={() => onRemove(key)} style={({ pressed }) => [s.middle, { height: size(44), marginTop: 4 * k, opacity: pressed ? 0.6 : 1 }]}><Text style={[s.text, { fontSize: 16 * k, textDecorationLine: 'underline' }]}>Take it off my list</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={({ pressed }) => [s.middle, { position: 'absolute', top: 14 * k, right: 12 * k, width: size(46), height: size(46), opacity: pressed ? 0.6 : 1 }]}>
          <Icon name="close" size={20 * k} />
        </Pressable>
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  shade: { backgroundColor: 'rgba(12,12,11,0.5)' },
  // The dates are small, so they get a darker glass than the other sheets.
  dark: { backgroundColor: 'rgba(20,14,12,0.4)' },
  row: { flexDirection: 'row', alignItems: 'center' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  cell: { flex: 1, textAlign: 'center' },
  title: { fontFamily: HEAVY, color: CREAM },
  text: { fontFamily: BODY, color: CREAM },
  bold: { fontFamily: BODY_BOLD, color: CREAM },
  main: { backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center' },
  mainText: { fontFamily: HEAVY, color: INK },
});
