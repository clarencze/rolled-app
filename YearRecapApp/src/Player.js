import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Chapter from './chapters';
import Rewrite from './Rewrite';
import { BODY, CREAM, Glass, HEAVY, Icon, INK, NATIVE, Photo } from './parts';

function Button({ icon, label, onPress, k, solid }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.button, solid && s.solid, { width: 44 * k, height: 44 * k, borderRadius: 22 * k, opacity: pressed ? 0.6 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <Icon name={icon} size={19 * k} color={solid ? INK : CREAM} />
    </Pressable>
  );
}

export default function Player({ story, w, h, k, still, onLook, onClose, onWords }) {
  const [at, setAt] = useState({ index: 0, run: 0 });
  const [paused, setPaused] = useState(false);
  const chapter = story[at.index];
  // One of these per visit to a chapter, so a chapter that just ended cannot affect the next one.
  const visit = useMemo(() => ({ run: at.run, progress: new Animated.Value(0), reached: 0 }), [at.run]);
  const { progress } = visit;
  const held = useRef(false);
  const [editing, setEditing] = useState(false);
  const last = at.index === story.length - 1;

  const go = useCallback((index) => {
    setPaused(false);
    setAt((a) => ({ index: Math.max(0, Math.min(story.length - 1, index)), run: a.run + 1 }));
  }, [story]);

  useEffect(() => onLook(chapter.look), [chapter, onLook]);
  // Have the next chapter's photos ready before it starts.
  useEffect(() => {
    const soon = (story[at.index + 1]?.photos ?? []).filter((p) => !p.moment).map((p) => p.src).filter((src) => typeof src === 'string' && src.startsWith('http'));
    if (soon.length) Image.prefetch(soon);
  }, [at, story]);
  useEffect(() => {
    if (paused) return undefined;
    const run = Animated.timing(progress, { toValue: 1, duration: chapter.seconds * 1000 * (1 - visit.reached), easing: Easing.linear, useNativeDriver: NATIVE });
    run.start(({ finished }) => {
      if (!finished) return;
      visit.reached = 1;
      if (last) setPaused(true);
      else go(at.index + 1);
    });
    return () => progress.stopAnimation((v) => { visit.reached = Math.max(visit.reached, v); });
  }, [visit, progress, paused, chapter, last, at.index, go]);

  // Lets the PC preview jump to any moment while testing.
  useEffect(() => {
    if (!__DEV__ || NATIVE) return undefined;
    window.recap = { story, index: at.index, paused, go, freeze: (v) => { setPaused(true); setTimeout(() => { visit.reached = v; progress.setValue(v); }, 30); } };
    return () => { delete window.recap; };
  }, [story, at, paused, go, visit, progress]);

  const toggle = () => (paused && visit.reached >= 1 ? go(last ? 0 : at.index + 1) : setPaused((p) => !p));
  const zone = (step) => ({
    onPress: () => (at.index + step < story.length ? go(at.index + step) : null),
    onLongPress: () => { held.current = !paused; setPaused(true); },
    onPressOut: () => { if (held.current) { held.current = false; setPaused(false); } },
    delayLongPress: 220,
  });
  const ctx = { w, h, k, progress, still, onLook, playing: !paused && !still };

  return (
    <View style={StyleSheet.absoluteFill}>
      <View key={at.run} style={StyleSheet.absoluteFill}><Chapter chapter={chapter} ctx={ctx} /></View>
      <Pressable accessible={false} tabIndex={-1} style={[s.zone, { left: 0, width: '34%' }]} {...zone(-1)} />
      <Pressable accessible={false} tabIndex={-1} style={[s.zone, { right: 0, width: '66%' }]} {...zone(1)} />
      <Glass radius={26 * k} style={[s.pill, { top: 20 * k, left: 20 * k, height: 52 * k, paddingLeft: 3 * k, paddingRight: 20 * k }]}>
        <Button icon="close" label="Close" onPress={onClose} k={k} />
        <Text style={[s.heavy, { fontSize: 22 * k, lineHeight: 32 * k }]}>{String(story[0].big)}</Text>
      </Glass>
      {chapter.type === 'month' && onWords && (
        <Glass radius={26 * k} style={[s.pill, { top: 20 * k, right: 20 * k, height: 52 * k, width: 52 * k, justifyContent: 'center' }]}>
          <Button icon="edit" label={`Change the text for ${chapter.title}`} onPress={() => { setPaused(true); setEditing(true); }} k={k} />
        </Glass>
      )}
      <Glass strong radius={36 * k} style={[s.pill, { bottom: 30 * k, left: 16 * k, right: 16 * k, height: 72 * k, paddingLeft: 9 * k, paddingRight: 9 * k }]}>
        <Animated.View style={{ transform: [{ rotate: still ? '0deg' : progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${Math.round(chapter.seconds * 40)}deg`] }) }] }}>
          <Photo photo={chapter.photos[0]} style={{ width: 54 * k, height: 54 * k, borderWidth: 3 * k, borderColor: CREAM }} radius={27 * k} />
          <View style={[s.hub, { width: 14 * k, height: 14 * k, borderRadius: 7 * k, left: 20 * k, top: 20 * k, borderWidth: 3 * k }]} />
        </Animated.View>
        <View style={[s.names, { marginLeft: 11 * k, marginRight: 6 * k }]} accessibilityLiveRegion="polite">
          <Text numberOfLines={1} style={[s.title, { fontSize: 19 * k, lineHeight: 26 * k }]}>{chapter.title}</Text>
          <Text numberOfLines={1} style={[s.sub, { fontSize: 13 * k, lineHeight: 16 * k }]}>{chapter.sub}</Text>
          <View style={[s.line, { height: 4 * k, marginTop: 4 * k }]}><Animated.View style={[s.fill, { transformOrigin: 'left', transform: [{ scaleX: progress }] }]} /></View>
        </View>
        <Button icon="back" label="Previous" onPress={() => go(at.index - 1)} k={k} />
        <Button solid icon={paused ? 'play' : 'pause'} label={paused ? 'Play' : 'Pause'} onPress={toggle} k={k} />
        <Button icon="next" label="Next" onPress={() => !last && go(at.index + 1)} k={k} />
      </Glass>
      {editing && (
        <Rewrite chapter={chapter} k={k} onCancel={() => { setEditing(false); setPaused(false); }}
          onSave={(words) => { onWords(chapter.slot, words); setEditing(false); setPaused(false); }} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  zone: { position: 'absolute', top: 0, bottom: 0 },
  pill: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  button: { alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: CREAM },
  heavy: { fontFamily: HEAVY, color: CREAM },
  hub: { position: 'absolute', backgroundColor: INK, borderColor: CREAM },
  names: { flex: 1 },
  title: { fontFamily: HEAVY, color: CREAM },
  sub: { fontFamily: BODY, color: CREAM },
  line: { borderRadius: 2, backgroundColor: 'rgba(255,245,228,0.28)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: '#ffd84a' },
});
