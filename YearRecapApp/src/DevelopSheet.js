// The one question before a roll is developed, and the wait after it.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { leftOf, partDone, timeFor } from './jobs';
import { BODY, CREAM, Glass, HEAVY, Icon, INK } from './parts';

const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

function wordsFor({ roll, photos, failed, notify }, { job, sending, other, now }) {
  if (failed) return ["Can't reach your PC", 'Check that the phone link is open on your PC, and that this iPhone is on its hotspot.', 'View it for now'];
  if (sending) return ['Sending your photos', `${num(sending.sent)} of ${num(sending.total)}. Keep the app open until this is done, after that you can go.`, null];
  if (job) return [leftOf(job, now), `The AI is looking at every photo. You can leave the app now. ${notify === false ? 'Come back later, your roll will be here.' : "You'll get a notification when your roll is ready."}`, 'Got it'];
  if (other) return [`Develop ${roll.title}`, 'Another roll is still being sent to your PC. This one can go right after it.', null];
  return [`Develop ${roll.title}`, `The AI on your PC looks at ${photos.length === 1 ? 'the last new photo' : `all ${num(photos.length)} new photos`} in this roll, and remembers them for the next one. Nothing goes online. Takes about ${timeFor(photos.length)}, and you don't have to wait here.`, 'Develop'];
}

export default function DevelopSheet({ sheet, darkroom, k, onDevelop, onView, onClose }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { key } = sheet.roll;
  const job = darkroom.jobs[key];
  const sending = darkroom.sending?.key === key ? darkroom.sending : null;
  const failed = !sending && (sheet.failed || (!!job && darkroom.away));
  const [title, text, button] = wordsFor({ ...sheet, failed }, { job, sending, other: !!darkroom.sending && !sending, now });
  const part = sending ? Math.max(0.04, sending.sent / sending.total) : job ? partDone(job, now) : 0;
  const press = failed ? onView : job ? onClose : onDevelop;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, s.shade]} />
      <Glass strong radius={26 * k} style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: 26 * k, padding: 20 * k, gap: 14 * k }}>
        <View accessibilityLiveRegion="polite" style={{ gap: 7 * k }}>
          <View style={[s.row, { gap: 10 * k, minHeight: 44 * k, paddingRight: 44 * k }]}>
            {!!sending && <ActivityIndicator color={CREAM} />}
            <Text style={[s.title, { fontSize: 25 * k, lineHeight: 34 * k }]}>{title}</Text>
          </View>
          <Text style={[s.text, { fontSize: 16 * k, lineHeight: 22 * k }]}>{text}</Text>
        </View>
        {part > 0 && !failed && <View style={[s.line, { height: 8 * k, borderRadius: 4 * k }]}><View style={[s.done, { width: `${part * 100}%`, borderRadius: 4 * k }]} /></View>}
        {button && (
          <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => [s.main, { height: 56 * k, borderRadius: 28 * k, opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[s.mainText, { fontSize: 23 * k, lineHeight: 32 * k }]}>{button}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={({ pressed }) => [s.close, { top: 14 * k, right: 12 * k, width: 46 * k, height: 46 * k, opacity: pressed ? 0.6 : 1 }]}>
          <Icon name="close" size={20 * k} />
        </Pressable>
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  shade: { backgroundColor: 'rgba(12,12,11,0.5)' },
  // The positions keep the text above the glass in the PC preview.
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { flexShrink: 1, fontFamily: HEAVY, color: CREAM },
  text: { fontFamily: BODY, color: CREAM },
  line: { backgroundColor: 'rgba(255,245,228,0.28)', overflow: 'hidden' },
  done: { height: '100%', backgroundColor: '#ffd84a' },
  main: { backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center' },
  mainText: { fontFamily: HEAVY, color: INK },
  close: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
