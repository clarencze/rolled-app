import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { Shrikhand_400Regular } from '@expo-google-fonts/shrikhand/400Regular';
import Player from './src/Player';
import Terrain from './src/Terrain';
import DevelopSheet from './src/DevelopSheet';
import { DEMO_NOW, demoItems } from './src/demo';
import { hasAccess, readLibrary } from './src/library';
import { Big, BODY, CREAM, Glass, INK, NATIVE, Word } from './src/parts';
import PickWeek from './src/PickWeek';
import Reel from './src/Reel';
import { firstDay, rollsOf, yearOf } from './src/rolls';
import Shelf from './src/Shelf';
import { makeRecap } from './src/recap';
import { keepMoments, keepOpened, keepPicked, keepShown, keepWords, readMoments, readOpened, readPicked, readSeen, readShown, readWords } from './src/keep';
import { photosOf, toLookAt } from './src/seen';
import { withWords } from './src/words';
import { canWrite } from './src/writer';
import { handIn, markSeen, useDarkroom } from './src/darkroom';
import { needsDeveloping } from './src/jobs';
import { askToNotify } from './src/remind';
import { watchVideos } from './src/watch';

const HOME_LOOK = 6;

// On a computer the app runs inside a phone-sized frame.
function useScreen() {
  const { width, height } = useWindowDimensions();
  if (NATIVE || width <= 520) return { w: width, h: height, framed: false };
  const h = Math.min(844, height - 24);
  return { w: Math.round((h * 390) / 844), h, framed: true };
}

export default function App() {
  const { w, h, framed } = useScreen();
  const k = Math.min(w / 390, h / 780);
  const [fontsReady, fontError] = useFonts({ Shrikhand_400Regular, Gabarito_600SemiBold, Gabarito_800ExtraBold });
  // "shelf" is all the photos, and "rolls" is made from them and the weeks you picked. "made" is the recap that was picked, before any
  // words are put in. "story" is what plays.
  const [shelf, setShelf] = useState(null);
  const [opened, setOpened] = useState(readOpened);
  const [picked, setPicked] = useState([]);
  const [picking, setPicking] = useState(false);
  const rolls = useMemo(() => (shelf ? rollsOf(shelf.items, shelf.now.getTime(), picked) : null), [shelf, picked]);
  const [made, setMade] = useState(null);
  const [words, setWords] = useState({});
  // "sheet" is the roll that was tapped but still has to be developed.
  const [sheet, setSheet] = useState(null);
  const darkroom = useDarkroom();
  const story = useMemo(() => (made ? withWords(made.story, words) : null), [made, words]);
  const [look, setLook] = useState(HOME_LOOK);
  const [busy, setBusy] = useState(null);
  const [step, setStep] = useState(null);
  const [note, setNote] = useState(null);
  const [still, setStill] = useState(false);

  // Follows the phone's Reduce Motion setting. The PC preview always moves, whatever Windows is set to.
  useEffect(() => {
    if (!NATIVE) return undefined;
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const watch = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => watch?.remove();
  }, []);

  // The best seconds of every video watched so far, so no video is watched twice.
  const moments = useRef(null);
  const early = useRef(null);
  const watch = async (items, roll, onStep, atOnce) => {
    moments.current ??= readMoments();
    Object.assign(moments.current, await watchVideos(items, roll, onStep, atOnce, moments.current));
    return moments.current;
  };
  const openDemo = () => {
    const items = demoItems(DEMO_NOW.getFullYear()).filter((i) => i.time <= DEMO_NOW.getTime());
    setNote(null);
    setPicked([]);
    setShelf({ items, now: DEMO_NOW, mine: false });
    // The preview starts on the made-up videos right away, so the year does not have to wait long.
    if (!NATIVE) early.current ??= watch(items, yearOf(DEMO_NOW.getFullYear()), null, 3);
  };
  const openMine = useCallback(async () => {
    setBusy('mine');
    setNote(null);
    try {
      const now = new Date();
      const { access, items } = await readLibrary(firstDay(now.getTime()));
      if (access === 'none') setNote({ text: 'Photo access is off. Turn on Full Access in Settings to see your rolls.', settings: true });
      else if (!items.some((i) => i.kind === 'photo')) setNote({ text: access === 'limited' ? 'None of the photos you shared are from this year or last year. Turn on Full Access in Settings.' : 'No photos from this year or last year on this phone.', settings: access === 'limited' });
      else {
        setPicked(readPicked());
        setShelf({ items, now, mine: true });
      }
    } catch (e) {
      setNote({ text: `Could not read your photos: ${e?.message ?? e}` });
    }
    setBusy(null);
  }, []);
  // Goes straight to your rolls once photo access was given.
  useEffect(() => { hasAccess().then((yes) => { if (yes) openMine(); }); }, [openMine]);
  // Coming back to the app picks up new photos, and rolls that got ready in the meantime.
  const idle = !!shelf?.mine && !made && !busy;
  useEffect(() => {
    if (!NATIVE || !idle) return undefined;
    const watcher = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      try {
        const now = new Date();
        const { items } = await readLibrary(firstDay(now.getTime()));
        if (items.length) setShelf((old) => (old?.mine ? { items, now, mine: true } : old));
      } catch { /* The rolls that are already there stay. */ }
    });
    return () => watcher.remove();
  }, [idle]);

  // What the AI saw and the text are saved for your own rolls. In the PC preview the made-up ones go the same way.
  const saves = shelf?.mine || !NATIVE;
  const seenIn = (items) => (saves ? readSeen() : Object.fromEntries(items.filter((p) => p.saw).map((p) => [p.id, p.saw])));
  const unroll = async (roll, onStep) => {
    if (!shelf.mine && early.current && ['year', 'half'].includes(roll.kind)) await early.current;
    const found = await watch(shelf.items, roll, (done, total) => onStep(total && done < total ? `Finding the best bits, ${done + 1} of ${total}` : null), NATIVE ? 2 : 3);
    if (shelf.mine) keepMoments(found);
    const recap = makeRecap(shelf.items, roll, { now: shelf.now, moments: found, seen: seenIn(shelf.items), saved: saves ? readWords(roll.key) : {}, shown: saves ? readShown() : [] });
    if (saves) {
      keepWords(roll.key, recap.words);
      keepShown(recap.shown);
    }
    return recap;
  };
  const view = async (roll) => {
    setSheet(null);
    setBusy(roll.key);
    try {
      const recap = await unroll(roll, setStep);
      const next = [...opened.filter((key) => key !== roll.key), roll.key];
      setOpened(next);
      if (shelf.mine) keepOpened(next);
      markSeen(roll.key);
      setWords(recap.words);
      setMade({ story: recap.story, roll });
    } catch (e) {
      setNote({ text: `Could not open this roll: ${e?.message ?? e}` });
    }
    setBusy(null);
    setStep(null);
  };
  const openRoll = (roll) => {
    const photos = canWrite && saves ? toLookAt(photosOf(shelf.items, roll), readSeen()) : [];
    if (darkroom.jobs[roll.key] || darkroom.sending?.key === roll.key || needsDeveloping(roll, photos.length, darkroom.done, shelf.now.getTime())) setSheet({ roll, photos });
    else view(roll);
  };
  // A picked week goes on the shelf and opens right away, so it is developed like any other roll.
  const choosePicked = (next) => { setPicked(next); if (shelf.mine) keepPicked(next); };
  const pickWeek = (key) => {
    const next = rolls.ready.some((r) => r.key === key) ? picked : [...picked, key];
    if (next !== picked) choosePicked(next);
    setPicking(false);
    openRoll(rollsOf(shelf.items, shelf.now.getTime(), next).ready.find((r) => r.key === key));
  };
  const develop = async () => {
    const { roll, photos } = sheet;
    const notify = await askToNotify();
    setSheet({ roll, photos, notify });
    try {
      await handIn(roll, photos);
    } catch {
      setSheet((old) => old && { ...old, failed: true });
    }
  };
  // The sheet closes by itself when the roll it is about gets ready.
  if (sheet && !sheet.failed && darkroom.done[sheet.roll.key]?.seen === false) setSheet(null);
  const change = useCallback((m, w) => {
    const next = { ...words, [m]: { ...w, mine: true } };
    setWords(next);
    if (saves && made) keepWords(made.roll.key, next);
  }, [words, made, saves]);
  const close = useCallback(() => { setMade(null); setLook(HOME_LOOK); }, []);

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <View style={[s.phone, { width: w, height: h }, framed && s.framed]}>
        <Terrain look={look} width={w} height={h} still={still} />
        {(fontsReady || fontError) && !story && shelf && (
          <Shelf
            rolls={rolls} now={shelf.now.getTime()} opened={opened} darkroom={darkroom} w={w} h={h} k={k} still={still} busy={busy} step={step} locked={!!busy || !!sheet || picking} onOpen={openRoll} onPick={() => setPicking(true)}
            onHome={() => setShelf(null)} bottom={note ? 260 * k : 0}
          />
        )}
        {(fontsReady || fontError) && !story && !shelf && (
          <View style={StyleSheet.absoluteFill}>
            <View style={{ position: 'absolute', left: 4 * k, top: 66 * k }}><Word width={w - 8 * k} max={190 * k} tall={h - 330 * k}>Rolled</Word></View>
            <Reel w={w} k={k} still={still} top={h * 0.5 - 274 * k} />
            <View pointerEvents="none" style={{ position: 'absolute', left: 4 * k, top: 66 * k }}><Word width={w - 8 * k} max={190 * k} front>Rolled</Word></View>
          </View>
        )}
        {(fontsReady || fontError) && !story && (!shelf || note) && (
          <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { padding: 24 * k, justifyContent: 'flex-end' }]}>
            {!shelf && !note && <Big size={34 * k} style={{ marginBottom: 12 * k }}>{'Every week,\nfully developed'}</Big>}
            {note && (
              <Glass strong radius={20 * k} style={{ padding: 16 * k, marginBottom: 12 * k, gap: 10 * k }}>
                <Text style={[s.text, { fontSize: 16 * k, lineHeight: 22 * k }]}>{note.text}</Text>
                <Pressable accessibilityRole="button" onPress={() => (note.settings ? Linking.openSettings() : setNote(null))} style={s.link}><Text style={[s.text, { fontSize: 16 * k, textDecorationLine: 'underline' }]}>{note.settings ? 'Open Settings' : 'OK'}</Text></Pressable>
              </Glass>
            )}
            {!shelf && NATIVE && (
              <Pressable accessibilityRole="button" disabled={!!busy} onPress={openMine} style={({ pressed }) => [s.main, { height: 60 * k, borderRadius: 30 * k, opacity: pressed ? 0.8 : 1 }]}>
                {busy === 'mine' ? <ActivityIndicator color={INK} /> : <Text style={[s.mainText, { fontSize: 25 * k, lineHeight: 34 * k }]}>Open my rolls</Text>}
              </Pressable>
            )}
            {!shelf && (
              <Pressable accessibilityRole="button" disabled={!!busy} onPress={openDemo} style={({ pressed }) => [NATIVE ? s.second : s.main, { height: (NATIVE ? 48 : 60) * k, borderRadius: 30 * k, opacity: pressed ? 0.8 : 1 }]}>
                <Text style={[NATIVE ? s.text : s.mainText, NATIVE ? { fontSize: 17 * k } : { fontSize: 25 * k, lineHeight: 34 * k }]}>{NATIVE ? 'Try it with made-up photos' : 'Open the rolls'}</Text>
              </Pressable>
            )}
            {!shelf && <Text style={[s.small, { fontSize: 14 * k, marginTop: 10 * k, marginBottom: 12 * k }]}>{NATIVE ? canWrite ? 'Nothing goes online. The AI runs on your PC.' : 'Your photos and videos stay on your phone.' : 'Preview with made-up photos.'}</Text>}
          </View>
        )}
        {(fontsReady || fontError) && !story && sheet && <DevelopSheet sheet={sheet} darkroom={darkroom} k={k} onDevelop={develop} onView={() => view(sheet.roll)} onClose={() => setSheet(null)} />}
        {(fontsReady || fontError) && !story && shelf && picking && (
          <PickWeek items={shelf.items} now={shelf.now.getTime()} ready={rolls.ready} picked={picked} k={k} onPick={pickWeek} onRemove={(key) => choosePicked(picked.filter((x) => x !== key))} onClose={() => setPicking(false)} />
        )}
        {story && <Player story={story} w={w} h={h} k={k} still={still} onLook={setLook} onClose={close} onWords={change} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0c0c0b', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  phone: { overflow: 'hidden', backgroundColor: '#171716' },
  framed: { borderRadius: 44, borderWidth: 0, boxShadow: '0 0 0 9px #232321, 0 0 0 10px #4a4a46' },
  main: { backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center' },
  mainText: { fontFamily: 'Shrikhand_400Regular', color: INK },
  second: { alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  text: { fontFamily: BODY, color: CREAM },
  small: { fontFamily: BODY, color: CREAM, textAlign: 'center' },
});
