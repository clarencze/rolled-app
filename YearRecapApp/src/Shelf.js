// The shelf: every recap is a roll of film. Finished ones have their photos pulled out, the others are still filling up.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { leftOf } from './jobs';
import { keepFolded, readFolded } from './keep';
import { isReminding, setReminding } from './remind';
import { Big, BODY, BODY_BOLD, CREAM, EASE, Film, Glass, HEAVY, Icon, INK, NATIVE, Word } from './parts';
import { groupsOf, WEEKS_BACK } from './rolls';
import { plural } from './story';
import { LOOKS_HEX } from './Terrain';

// A film canister. The number is how many days are on it.
function Can({ roll, height }) {
  const [, , bright, light] = LOOKS_HEX[roll.look];
  const id = `can-${roll.key}`;
  const long = String(roll.days).length > 2;
  return (
    <Svg width={(height * 100) / 140} height={height} viewBox="0 0 100 140">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity="0.45" /><Stop offset="0.2" stopColor="#fff" stopOpacity="0.1" /><Stop offset="0.32" stopColor="#fff" stopOpacity="0.55" />
          <Stop offset="0.46" stopColor="#fff" stopOpacity="0" /><Stop offset="0.75" stopColor="#000" stopOpacity="0.08" /><Stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </LinearGradient>
      </Defs>
      <Rect x="34" y="0" width="26" height="14" rx="4" fill="#120b08" /><Rect x="38" y="126" width="18" height="14" rx="4" fill="#120b08" />
      <Rect x="84" y="20" width="15" height="100" rx="3" fill="#120b08" />
      <Rect x="5" y="16" width="84" height="108" fill={bright} />
      <Path d="M5 100L89 78V124H5z" fill={light} /><Path d="M5 94L89 72V78L5 100z" fill={INK} />
      <Rect x="5" y="16" width="84" height="108" fill={`url(#${id})`} />
      {[8, 119].map((y) => [<Rect key={y} x="1" y={y} width="92" height="13" rx="4" fill="#3a2b25" />, <Rect key={`${y}s`} x="1" y={y} width="92" height="13" rx="4" fill={`url(#${id})`} />])}
      <SvgText x="46" y={long ? 66 : 70} textAnchor="middle" fontFamily={HEAVY} fontSize={long ? 35 : 48} fill={INK}>{roll.days}</SvgText>
      <SvgText x="47" y="115" textAnchor="middle" fontFamily={BODY_BOLD} fontSize="16" fill={INK}>days</SvgText>
    </Svg>
  );
}

function Tag({ children, k, style }) {
  return <Text style={[s.tag, { fontSize: 14 * k, lineHeight: 18 * k, paddingHorizontal: 10 * k, paddingVertical: 3 * k, borderRadius: 12 * k }, style]}>{children}</Text>;
}

const ROLL_UP = 380;
// How tall the canister is, how much room the words above the film get, and the size of the title.
const SIZES = { year: [168, 64, 34], half: [154, 59, 30] };
function Roll({ roll, k, w, busy, step, locked, still, order, leaving, onOpen, tag, timeLeft }) {
  const [pull] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return undefined;
    // The film goes back into the canister when its part of the shelf is folded.
    const run = Animated.timing(pull, leaving ? { toValue: 0, duration: ROLL_UP, easing: EASE.out, useNativeDriver: NATIVE } : { toValue: 1, duration: 800, delay: 120 + Math.min(order, 4) * 130, easing: EASE.out, useNativeDriver: NATIVE });
    run.start();
    return () => run.stop();
  }, [pull, still, order, leaving]);
  const [tall, head, title] = (SIZES[roll.kind] ?? [140, 54, 27]).map((n) => n * k);
  const can = (tall * 100) / 140;
  const left = 18 * k;
  const edge = 12;
  const frame = tall - head - edge * 2 * k - 6 * k;
  const photos = useMemo(() => Array.from({ length: 5 }, (_, i) => roll.covers[i] ?? null), [roll]);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Play ${roll.title}, ${roll.line}, ${roll.count} photos`} accessibilityState={{ busy, disabled: locked }} disabled={locked} onPress={() => onOpen(roll)}
      style={({ pressed }) => ({ height: tall, marginBottom: 26 * k, opacity: locked && !busy ? 0.55 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={{ position: 'absolute', left: left + can * 0.92, right: 0, top: head, bottom: 0, overflow: 'hidden' }}>
        <Animated.View style={{ transform: [{ translateX: pull.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }}>
          <Film photos={photos} frame={[frame * 1.22, frame]} k={k} edge={edge} numbers={0} />
        </Animated.View>
      </View>
      <View style={[s.can, { left, height: tall, width: can }]}><Can roll={roll} height={tall} /></View>
      <View style={{ position: 'absolute', left: left + can + 12 * k, right: 16 * k, top: 0, height: head - 3 * k, justifyContent: 'flex-end' }}>
        <Big size={title} lines={1} style={{ paddingTop: 2 * k, paddingBottom: 0 }}>{roll.title}</Big>
        <Text numberOfLines={1} accessibilityLiveRegion="polite" style={[s.text, { fontSize: 15 * k, lineHeight: 19 * k }]}>{busy ? step ?? 'Rolling it out' : timeLeft ? `Developing. ${timeLeft}` : `${roll.line}, ${plural(roll.count, 'photo')}`}</Text>
      </View>
      {busy ? <View style={{ position: 'absolute', right: 20 * k, top: 6 * k }}><ActivityIndicator color={CREAM} /></View> : tag && <Tag k={k} style={{ position: 'absolute', right: 16 * k, top: 2 * k, transform: [{ rotate: '4deg' }] }}>{tag}</Tag>}
    </Pressable>
  );
}

// A roll that is not ready yet, with how far along it is.
function Filling({ roll, k, wide }) {
  return (
    <Glass radius={20 * k} style={{ width: wide, height: 78 * k, flexDirection: 'row', alignItems: 'center', paddingLeft: 8 * k, paddingRight: 8 * k, gap: 6 * k }}>
      <View style={s.above}><Can roll={roll} height={54 * k} /></View>
      <View accessible accessibilityLabel={`${roll.name}, ${roll.line}`} style={[s.above, { flex: 1 }]}>
        <Big size={18 * k} lines={1} style={{ paddingTop: 1 * k, paddingBottom: 1 * k }}>{roll.name}</Big>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.text, { fontSize: 13 * k, lineHeight: 17 * k }]}>{roll.line}</Text>
        <View style={[s.line, { height: 5 * k, marginTop: 5 * k, borderRadius: 3 * k }]}><View style={[s.done, { width: `${Math.max(4, roll.part * 100)}%`, borderRadius: 3 * k }]} /></View>
      </View>
    </Glass>
  );
}

function Reminder({ k }) {
  const [state, setState] = useState('off');
  useEffect(() => { isReminding().then((on) => on && setState('on')); }, []);
  const flip = () => setReminding(state !== 'on').then(setState, () => setState('blocked'));
  const on = state === 'on';
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Remind me on Sundays" onPress={flip} style={({ pressed }) => [s.row, { minHeight: 52 * k, gap: 12 * k, opacity: pressed ? 0.7 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[s.text, { fontSize: 17 * k, lineHeight: 22 * k }]}>Remind me on Sundays</Text>
        <Text accessibilityLiveRegion="polite" style={[s.text, { fontSize: 14 * k, lineHeight: 18 * k }]}>{state === 'blocked' ? 'Turn on notifications in Settings first' : on ? 'At 6 PM, when your week is ready' : 'When your week is ready'}</Text>
      </View>
      <View style={{ width: 52 * k, height: 32 * k, borderRadius: 16 * k, padding: 3 * k, backgroundColor: on ? '#ffd84a' : 'rgba(255,245,228,0.28)', alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 26 * k, height: 26 * k, borderRadius: 13 * k, backgroundColor: on ? INK : CREAM }} />
      </View>
    </Pressable>
  );
}

// The name of a part of the shelf. Tap it to fold its rolls away, and again to get them back.
function Heading({ group, k, folded, tag, locked, onFold, onPick }) {
  return (
    <View style={{ paddingHorizontal: 20 * k, paddingTop: 10 * k, paddingBottom: (folded ? 6 : 16) * k }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${group.title}, ${plural(group.count, 'roll')}`} accessibilityState={{ expanded: !folded, disabled: locked }} disabled={locked} onPress={onFold} style={({ pressed }) => [s.row, { minHeight: 52 * k, gap: 10 * k, opacity: pressed ? 0.7 : 1 }]}>
        <Big size={38 * k} lines={1}>{group.title}</Big>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>{folded && tag && <Tag k={k}>{tag}</Tag>}</View>
        <Text style={[s.text, { fontSize: 16 * k, lineHeight: 21 * k }]}>{folded ? plural(group.count, 'roll') : 'Hide'}</Text>
        <View style={{ transform: [{ rotate: folded ? '0deg' : '180deg' }] }}><Icon name="down" size={20 * k} /></View>
      </Pressable>
      {group.key === 'weeks' && !folded && (
        <View style={[s.row, { gap: 14 * k, marginTop: 2 * k }]}>
          <Text style={[s.text, { flex: 1, fontSize: 15 * k, lineHeight: 20 * k }]}>{`Only your last ${WEEKS_BACK}\nweeks show here.`}</Text>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: locked }} disabled={locked} onPress={onPick} style={({ pressed }) => [s.row, s.pick, { height: Math.max(44, 46 * k), borderRadius: 24 * k, paddingHorizontal: 16 * k, gap: 7 * k, opacity: pressed ? 0.8 : 1 }]}>
            <Icon name="plus" size={15 * k} color={INK} />
            <Text style={{ fontFamily: BODY_BOLD, color: INK, fontSize: 16 * k, lineHeight: 21 * k }}>Pick a week</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function Shelf({ rolls, now, opened, darkroom, w, h, k, still, busy, step, locked, onOpen, onPick, onHome, bottom }) {
  const { ready, filling } = rolls;
  const [folded, setFolded] = useState(readFolded);
  const [leaving, setLeaving] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const groups = useMemo(() => groupsOf(ready, now).map((g) => ({ ...g, rolls: g.data, count: g.data.length, data: folded.includes(g.key) ? [] : g.data })), [ready, now, folded]);
  const fold = (key) => {
    if (leaving) return;
    const next = folded.includes(key) ? folded.filter((x) => x !== key) : [...folded, key];
    const done = () => { setFolded(next); setLeaving(null); };
    keepFolded(next);
    if (still || next.length < folded.length) return done();
    setLeaving(key);
    timer.current = setTimeout(done, ROLL_UP);
  };
  const tagOf = (r) => (darkroom.jobs[r.key] ? null : darkroom.done[r.key]?.seen === false ? 'Ready' : r.fresh && !opened.includes(r.key) ? 'New' : null);
  const wide = (w - 32 * k - 10 * k * (Math.min(2, filling.length) - 1)) / Math.min(2, filling.length || 1);
  return (
    <>
    <Svg pointerEvents="none" width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.1" stopColor={INK} stopOpacity="0" /><Stop offset="0.5" stopColor={INK} stopOpacity="0.46" /></LinearGradient></Defs>
      <Rect width={w} height={h} fill="url(#dusk)" />
    </Svg>
    <SectionList
      sections={groups} stickySectionHeadersEnabled={false} keyExtractor={(r) => r.key} initialNumToRender={5} windowSize={5} showsVerticalScrollIndicator={false}
      style={StyleSheet.absoluteFill} contentContainerStyle={{ paddingBottom: 30 * k + (bottom ?? 0) }}
      renderItem={({ item, index, section }) => <Roll roll={item} order={index} leaving={leaving === section.key} k={k} w={w} still={still} busy={busy === item.key} step={step} locked={locked} timeLeft={darkroom.sending?.key === item.key ? 'Keep the app open' : darkroom.jobs[item.key] && leftOf(darkroom.jobs[item.key], darkroom.now)} tag={tagOf(item)} onOpen={onOpen} />}
      renderSectionHeader={({ section }) => section.title && (
        <Heading group={section} k={k} folded={folded.includes(section.key)} tag={['Ready', 'New'].find((t) => section.rolls.some((r) => tagOf(r) === t))} locked={locked} onFold={() => fold(section.key)} onPick={onPick} />
      )}
      ListHeaderComponent={(
        <View style={{ paddingTop: 88 * k, paddingBottom: 26 * k }}>
          <View style={{ marginLeft: 4 * k }}><Word width={w - 8 * k} max={190 * k} rows={2}>Rolled</Word></View>
          <View style={{ paddingHorizontal: 16 * k, marginTop: 24 * k }}>
            <Text style={[s.text, { fontSize: 17 * k, lineHeight: 22 * k, marginBottom: 8 * k, marginLeft: 4 * k }]}>Still developing</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 * k }}>{filling.map((r) => <Filling key={r.key} roll={r} k={k} wide={wide} />)}</View>
          </View>
        </View>
      )}
      ListEmptyComponent={<View style={{ paddingHorizontal: 20 * k, paddingBottom: 20 * k }}><Big size={30 * k}>Nothing developed yet</Big><Text style={[s.text, { fontSize: 17 * k, lineHeight: 23 * k }]}>Take a few photos. Your first roll is ready on Sunday.</Text></View>}
      ListFooterComponent={(
        <View style={{ paddingHorizontal: 20 * k, gap: 8 * k }}>
          <Reminder k={k} />
        </View>
      )}
    />
    <Glass strong radius={26 * k} style={{ position: 'absolute', top: 20 * k, left: 20 * k, width: 52 * k, height: 52 * k }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Home" accessibilityState={{ disabled: locked }} disabled={locked} onPress={onHome} style={({ pressed }) => [s.home, { opacity: locked ? 0.5 : pressed ? 0.6 : 1 }]}>
        <Icon name="home" size={22 * k} />
      </Pressable>
    </Glass>
    </>
  );
}

const s = StyleSheet.create({
  can: { position: 'absolute', top: 0, ...(NATIVE ? { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } } : { filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.35))' }) },
  tag: { overflow: 'hidden', fontFamily: BODY_BOLD, color: INK, backgroundColor: '#ffd84a' },
  text: { fontFamily: BODY, color: CREAM, textShadow: '0 1px 8px rgba(0,0,0,0.45)' },
  home: { flex: 1, zIndex: 1, alignItems: 'center', justifyContent: 'center' },
  pick: { backgroundColor: CREAM },
  above: { position: 'relative', zIndex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { backgroundColor: 'rgba(255,245,228,0.28)', overflow: 'hidden' },
  done: { height: '100%', backgroundColor: '#ffd84a' },
});
