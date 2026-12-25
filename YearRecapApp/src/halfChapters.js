// The two screens only the half year has.
import { useMemo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Big, BODY, BODY_BOLD, ClockText, CREAM, EASE, Film, HEAVY, INK, Photo, Rise, track, Word } from './parts';
import { useMoment } from './useMoment';

// The same minute of the day in two different months, one above the other, with the clock on the film between them.
export function Twins({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, pairs, from, each } = chapter;
  const last = pairs.length - 1;
  const at = useMoment(ctx, seconds, (t) => Math.max(-1, Math.min(last, Math.floor((t - from) / each))));
  // The clock runs on to a pair's time while that pair slides in, then rests on it.
  const minute = useMoment(ctx, seconds, (t) => {
    const i = Math.max(0, Math.min(last, Math.floor((t - from) / each)));
    if (!i || still) return pairs[i].minute;
    const part = Math.min(1, (t - from - i * each) / 0.45);
    return Math.round(pairs[i - 1].minute + (pairs[i].minute - pairs[i - 1].minute) * part);
  });
  const half = h / 2;
  const frame = [58 * k, 58 * k];
  const strip = frame[1] + 24 * k;
  const frames = Math.ceil((w * 1.2) / (frame[0] + 7 * k));
  const wide = frames * (frame[0] + 7 * k);
  return (
    <>
      <Animated.View style={[s.center, { top: h * 0.3, opacity: track(progress, seconds, from - 0.3, from, 1, 0) }]}>
        <Rise progress={progress} seconds={seconds} at={0} still={still}><Big size={50 * k} align="center">{'The same\nminute'}</Big></Rise>
        <Rise progress={progress} seconds={seconds} at={0.45} still={still}><Big size={44 * k} align="center">{'months apart'}</Big></Rise>
      </Animated.View>
      {pairs.map((pair, i) => i >= at - 1 && i <= at + 1 && (
        <View key={pair.minute} style={[StyleSheet.absoluteFill, { opacity: i <= at ? 1 : 0 }]}>
          {pair.photos.map((photo, n) => {
            const start = from + i * each;
            const side = n ? 1 : -1;
            return (
              <Animated.View key={photo.id} style={{ position: 'absolute', left: 0, top: n * half, width: w, height: half, overflow: 'hidden', transform: [{ translateX: still ? 0 : track(progress, seconds, start, start + 0.45, side * w, 0) }] }}>
                <Animated.View style={[s.fill, { transform: [{ scale: still ? 1 : track(progress, seconds, start, start + each, 1.14, 1.02) }] }]}><Photo photo={photo} style={s.fill} radius={0} /></Animated.View>
                <Animated.View style={[s.date, { borderRadius: 14 * k, paddingHorizontal: 13 * k, paddingTop: 4 * k, paddingBottom: 2 * k, backgroundColor: n ? '#ff9cc8' : '#ffd84a', transform: [{ rotate: '-4deg' }, { scale: still ? 1 : track(progress, seconds, start + 0.35, start + 0.75, 0, 1, EASE.drop) }] }, n ? { right: 20 * k, top: strip / 2 + 14 * k } : { left: 20 * k, bottom: strip / 2 + 14 * k }]}>
                  <Text style={[s.dateText, { fontSize: 25 * k, lineHeight: 34 * k }]}>{pair.dates[n]}</Text>
                </Animated.View>
              </Animated.View>
            );
          })}
        </View>
      ))}
      <Animated.View style={{ position: 'absolute', left: (w - wide) / 2, top: half - strip / 2, width: wide, height: strip, boxShadow: '0 8px 22px rgba(0,0,0,0.4)', opacity: track(progress, seconds, from - 0.05, from + 0.1, 0, 1), transform: [{ rotate: '-4deg' }] }}>
        <Film photos={Array(frames).fill(null)} frame={frame} k={k} edge={12} numbers={0} />
        <View style={[s.center, { top: 12 * k, height: frame[1], alignItems: 'center', justifyContent: 'center' }]}><ClockText minute={minute} width={300 * k} /></View>
      </Animated.View>
    </>
  );
}

// Every month starts on day 1 and pulls out film for each photo it took. The first one over the line had the most.
export function Race({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, lanes, most, from, run } = chapter;
  const done = from + run;
  const days = lanes[0].steps.length;
  const day = useMoment(ctx, seconds, (t) => (still ? days : Math.max(0, Math.min(days, Math.floor(((t - from) / run) * days)))));
  const top = 178 * k;
  const row = (h - top - 222 * k) / lanes.length;
  const edge = 9.5;
  const tall = row - 6 * k - edge * 2 * k;
  const wide = tall * 1.32;
  const left = 74 * k;
  const long = w - left - 62 * k;
  const frames = Math.ceil(long / (wide + 7 * k)) + 1;
  const film = frames * (wide + 7 * k);
  const box = 7 * k;
  const slides = useMemo(() => lanes.map(({ steps }) => (still ? (steps[days - 1] / most) * long - film : progress.interpolate({
    inputRange: [0, ...steps.map((_, i) => (from + (run * (i + 1)) / days) / seconds)],
    outputRange: [-film, ...steps.map((n) => (n / most) * long - film)],
    extrapolate: 'clamp',
  }))), [lanes, still, days, most, long, film, progress, from, run, seconds]);
  return (
    <>
      <Rise progress={progress} seconds={seconds} at={0} still={still} style={{ position: 'absolute', left: 10 * k, top: 88 * k }}><Word width={w - 20 * k} max={120 * k}>Photo finish</Word></Rise>
      <Animated.View style={{ position: 'absolute', left: left + long, top, opacity: track(progress, seconds, 0.4, 0.7, 0, 1) }}>
        <Svg width={box * 2} height={row * lanes.length}>
          {Array.from({ length: Math.floor((row * lanes.length) / box) }, (_, i) => [0, 1].map((x) => <Rect key={`${i}-${x}`} x={x * box} y={i * box} width={box} height={box} fill={(i + x) % 2 ? CREAM : INK} />))}
        </Svg>
      </Animated.View>
      {lanes.map((lane, i) => {
        const count = day ? lane.steps[day - 1] : 0;
        return (
          <Animated.View key={lane.name} style={{ position: 'absolute', left: 0, right: 0, top: top + i * row, height: row, opacity: lane.won ? 1 : track(progress, seconds, done + 0.1, done + 0.5, 1, 0.7) }}>
            <View style={{ position: 'absolute', left, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
              {lane.count > 0 && (
                <Animated.View style={{ position: 'absolute', left: 0, top: 3 * k, transform: [{ translateX: slides[i] }] }}>
                  <Film photos={Array.from({ length: frames }, (_, n) => lane.photos[frames - 1 - n] ?? null)} frame={[wide, tall]} k={k} edge={edge} numbers={0} />
                  {count > 0 && (
                    <View style={[s.count, { left: film + 5 * k, top: (row - 6 * k) / 2 - 14 * k, height: 28 * k, minWidth: 28 * k, borderRadius: 14 * k, paddingHorizontal: 7 * k, backgroundColor: lane.won && day === days ? '#ffd84a' : CREAM }]}>
                      <Text accessibilityLabel={`${count} photos`} style={[s.countText, { fontSize: 15 * k, lineHeight: 19 * k }]}>{count}</Text>
                    </View>
                  )}
                </Animated.View>
              )}
            </View>
            <Rise progress={progress} seconds={seconds} at={0.2 + i * 0.08} still={still} from={10} style={{ position: 'absolute', left: 14 * k, top: 0, bottom: 0, justifyContent: 'center' }}>
              <Big size={21 * k} style={{ opacity: lane.count ? 1 : 0.62 }}>{lane.name}</Big>
            </Rise>
          </Animated.View>
        );
      })}
      {!still && (
        <Animated.View style={{ position: 'absolute', left: 24 * k, bottom: 138 * k, opacity: track(progress, seconds, done, done + 0.25, 1, 0) }}>
          <Rise progress={progress} seconds={seconds} at={0.6}><Big size={46 * k}>{`Day ${Math.max(1, day)}`}</Big></Rise>
        </Animated.View>
      )}
      <Rise progress={progress} seconds={seconds} at={done + 0.25} still={still} style={{ position: 'absolute', left: 24 * k, right: 20 * k, bottom: 122 * k }}>
        <Big size={42 * k} lines={1}>{chapter.name}</Big>
        <Text style={[s.fact, { fontSize: 18 * k, lineHeight: 23 * k }]}>{chapter.say}</Text>
      </Rise>
    </>
  );
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  center: { position: 'absolute', left: 0, right: 0 },
  date: { position: 'absolute', boxShadow: '0 6px 14px rgba(0,0,0,0.32)' },
  dateText: { fontFamily: HEAVY, color: INK },
  fact: { fontFamily: BODY, color: CREAM, textShadow: '0 1px 8px rgba(0,0,0,0.45)' },
  count: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: BODY_BOLD, color: INK },
});
