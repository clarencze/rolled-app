import { useEffect, useMemo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Clip from './Clip';
import { Race, Twins } from './halfChapters';
import { balance, Big, BODY, BODY_BOLD, ClockText, CREAM, Dated, EASE, Film, HEAVY, INK, Photo, Rise, Sticker, track, Word } from './parts';
import { clockAngles, lookAt } from './story';
import { useMoment } from './useMoment';

// Where each print lands on the pile, from the bottom of the pile to the top.
const SPOTS = [[-0.3, -0.35], [0.31, -0.31], [0.0, -0.37], [-0.34, 0.03], [0.34, 0.06], [-0.27, 0.36], [0.28, 0.37], [0.01, 0.32], [-0.13, -0.07], [0.12, 0.05]];
const FEW = { 1: [[0, 0]], 2: [[-0.17, -0.12], [0.17, 0.12]], 3: [[-0.22, -0.2], [0.23, -0.05], [-0.05, 0.22]], 4: [[-0.23, -0.24], [0.23, -0.2], [-0.21, 0.23], [0.22, 0.25]] };
const TILT = [-9, 7, 3, 8, -7, -5, 10, -4, 6, -3];

// How every photo arrives: thrown in from the side, a little too big, then settling at its tilt.
function useDrop({ ctx, seconds, at, i, tilt }) {
  const { progress, still, k } = ctx;
  return useMemo(() => {
    const side = i % 2 ? 1 : -1;
    const go = (from, to, ease) => (still ? to : track(progress, seconds, at, at + 0.5, from, to, ease));
    return {
      opacity: track(progress, seconds, at, at + 0.14, 0, 1),
      transform: [
        { translateX: go(side * 190 * k, 0) }, { translateY: go(-120 * k, 0) },
        { rotate: still ? `${tilt}deg` : track(progress, seconds, at, at + 0.5, tilt + side * 26, tilt).interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) },
        { scale: go(1.55, 1, EASE.drop) },
      ],
    };
  }, [progress, still, k, i, tilt, seconds, at]);
}
const inside = (photo, ctx, radius) => (photo.moment ? <Clip clip={photo} play={ctx.playing} style={s.fill} radius={radius} /> : <Photo photo={photo} style={s.fill} radius={radius} />);

function Print({ photo, i, n, area, at, ctx, seconds }) {
  const { k } = ctx;
  const [x, y] = (FEW[n] ?? SPOTS.slice(-n))[i];
  const size = (n === 1 ? 250 : n === 2 ? 195 : n <= 4 ? 162 : n <= 7 ? 150 : 138) * (photo.moment && n > 2 ? 1.25 : 1) * k;
  const drop = useDrop({ ctx, seconds, at, i, tilt: TILT[(i + n) % 10] });
  return (
    <Animated.View style={[s.print, { padding: 5 * k, borderRadius: 5 * k, width: size, height: size * 1.25, left: area.w / 2 + x * area.w * 0.84 - size / 2, top: area.h / 2 + y * area.h * 0.82 - size * 0.625 }, drop]}>
      <Dated photo={photo} size={size} style={s.fill}>{inside(photo, ctx, 2 * k)}</Dated>
    </Animated.View>
  );
}

// A photo cut into a shape: an arch, a circle, a pill or a leaf.
const cutTo = (kind, w, h, k) => {
  const round = Math.min(w, h) / 2;
  if (kind === 'arch') return { borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2, borderBottomLeftRadius: 14 * k, borderBottomRightRadius: 14 * k };
  if (kind === 'leaf') return { borderTopLeftRadius: round, borderBottomRightRadius: round, borderTopRightRadius: 12 * k, borderBottomLeftRadius: 12 * k };
  return { borderRadius: kind === 'soft' ? 18 * k : round };
};
function Shape({ photo, kind, w, h, at, i = 0, tilt = 0, ctx, seconds, style }) {
  const drop = useDrop({ ctx, seconds, at, i, tilt });
  return (
    <Animated.View style={[s.shape, cutTo(kind, w, h, ctx.k), { width: w, height: h, borderWidth: 4 * ctx.k }, style, drop]}>
      {inside(photo, ctx, 0)}
    </Animated.View>
  );
}

function Pile({ photos, ctx, seconds, from, gap, area }) {
  return photos.map((p, i) => <Print key={p.id} photo={p} i={i} n={photos.length} area={area} at={from + i * gap} ctx={ctx} seconds={seconds} />);
}

// Two strips of film sliding past each other.
function Strips({ photos, ctx, seconds, top, height }) {
  const { w, k, progress, still } = ctx;
  const stills = photos.filter((p) => !p.moment);
  const frame = [112 * k, Math.min(132 * k, (height - 92 * k) / 2)];
  const step = frame[0] + 7 * k;
  const rows = [0, 1].map((r) => {
    const own = photos.filter((_, i) => photos.length < 4 || i % 2 === r);
    // The strip has to be longer than the screen. A video is only used once.
    const more = Math.max(6, Math.ceil((w * 1.9) / step));
    return Array.from({ length: more }, (_, i) => (i < own.length ? own[own.length - 1 - i] : stills[(i * 2 + r) % stills.length] ?? own[i % own.length]));
  });
  return rows.map((row, r) => {
    const travel = row.length * step - w * 1.25;
    const [from, to] = r ? [-travel, 0] : [0, -travel];
    return (
      <Animated.View key={r} style={{ position: 'absolute', left: -w * 0.1, top: top + r * (frame[1] + 42 * k), boxShadow: '0 10px 22px rgba(0,0,0,0.3)', opacity: track(progress, seconds, 0.7 + r * 0.2, 1.1 + r * 0.2, 0, 1), transform: [{ rotate: '-8deg' }, { translateX: still ? (from + to) / 2 : track(progress, seconds, 0.7, seconds, from, to, (t) => 1 - (1 - t) ** 2.2) }] }}>
        <Film photos={row} frame={frame} k={k} numbers={r * 12 + 1} render={(p) => inside(p, ctx, 3 * k)} />
      </Animated.View>
    );
  });
}

// One big arch in the middle with smaller shapes around it.
const AROUND = [['circle', 104, 104, -0.36, -0.36, -8], ['pill', 80, 138, 0.385, -0.27, 9], ['leaf', 104, 118, 0.35, 0.35, -7], ['pill', 80, 128, -0.385, 0.3, 8]];
function Arch({ photos, ctx, seconds, top, height }) {
  const { w, k } = ctx;
  const hero = photos.find((p) => p.moment) ?? photos.find((p) => p.favorite) ?? photos[0];
  const rest = photos.filter((p) => p !== hero);
  const big = [Math.min(232 * k, height * 0.7), height * 0.96];
  return (
    <>
      <Shape photo={hero} kind="arch" w={big[0]} h={big[1]} at={1} tilt={-2} ctx={ctx} seconds={seconds} style={{ left: (w - big[0]) / 2, top: top + height * 0.02 }} />
      {rest.slice(0, 4).map((p, i) => {
        const [kind, a, b, x, y, tilt] = AROUND[i];
        return <Shape key={p.id} photo={p} kind={kind} w={a * k} h={b * k} at={1.5 + i * 0.28} i={i} tilt={tilt} ctx={ctx} seconds={seconds} style={{ left: w / 2 + x * w - (a * k) / 2, top: top + height / 2 + y * height - (b * k) / 2 }} />;
      })}
    </>
  );
}

// Prints opening like a hand of cards, with the best one in front.
function Fan({ photos, ctx, seconds, top, height }) {
  const { w, k, progress, still } = ctx;
  const front = photos.find((p) => p.moment) ?? photos.find((p) => p.favorite) ?? photos[0];
  const back = photos.filter((p) => p !== front).slice(0, 6);
  const card = [128 * k, 172 * k];
  const size = Math.min(188 * k, height * 0.56);
  return (
    <>
      {back.map((p, i) => {
        const angle = (i - (back.length - 1) / 2) * (back.length > 4 ? 25 : 30);
        return (
          <Animated.View key={p.id} style={[s.print, { padding: 5 * k, borderRadius: 5 * k, width: card[0], height: card[1], left: (w - card[0]) / 2, top: top + height * 0.05, transformOrigin: '50% 128%', opacity: track(progress, seconds, 0.9, 1.05, 0, 1), transform: [{ rotate: still ? `${angle}deg` : track(progress, seconds, 1.05 + i * 0.05, 1.75 + i * 0.05, 0, angle, EASE.drop).interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }]}>
            <Dated photo={p} size={card[0]} radius={2 * k} style={s.fill} />
          </Animated.View>
        );
      })}
      <Card photo={front} ctx={ctx} seconds={seconds} at={1.95} tilt={-3} width={size} style={{ left: (w - size) / 2, top: top + height - size * 1.25 - 4 * k }} />
    </>
  );
}

// A month: its name in giant letters, photos woven through them, then what happened.
function Month({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, photos } = chapter;
  const layout = photos.length < 4 ? 0 : chapter.look % 4;
  const wordTop = 86 * k;
  const words = (chapter.written ? 158 : 132) * k;
  const top = 164 * k;
  const height = h - top - words - 134 * k;
  const title = useMemo(() => ({
    opacity: track(progress, seconds, 0, 0.3, 0, 1),
    transform: still ? [] : [
      { translateY: track(progress, seconds, 0.75, 1.25, h * 0.24, 0, EASE.move) },
      { scale: track(progress, seconds, 0, 0.5, 1.4, 1) },
    ],
  }), [progress, seconds, still, h]);
  const word = { width: w - 12 * k, max: 176 * k, children: chapter.big };
  const View_ = [null, Strips, Arch, Fan][layout];
  const name = balance(chapter.name, 19);
  const longest = Math.max(...name.split('\n').map((l) => l.length));
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: 6 * k, top: wordTop }, title]}><Word {...word} tall={176 * k} /></Animated.View>
      {View_ ? <View_ photos={photos} ctx={ctx} seconds={seconds} top={top} height={height} /> : (
        <View style={{ position: 'absolute', left: 12 * k, top, width: w - 24 * k, height }}>
          <Pile photos={photos} ctx={ctx} seconds={seconds} from={1.05} gap={0.22} area={{ w: w - 24 * k, h: height }} />
        </View>
      )}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 6 * k, top: wordTop }, title]}><Word {...word} front /></Animated.View>
      <View style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: 122 * k, height: words, justifyContent: 'center' }}>
        <Rise progress={progress} seconds={seconds} at={1.35} still={still}><Big size={Math.min(34, 560 / longest) * k} lines={2}>{name}</Big></Rise>
        <Rise progress={progress} seconds={seconds} at={2} still={still}><Text style={[s.fact, { fontSize: 18 * k, lineHeight: 23 * k, marginTop: 2 * k }]}>{chapter.say}</Text></Rise>
      </View>
    </>
  );
}

function Intro({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds } = chapter;
  const area = { w: w - 24 * k, h: h * 0.5 };
  const word = { width: w - 8 * k, max: 200 * k, children: chapter.big };
  return (
    <>
      <Rise progress={progress} seconds={seconds} at={0} still={still} from={90} style={{ position: 'absolute', left: 4 * k, top: 92 * k }}><Word {...word} tall={h - 330 * k} /></Rise>
      <View style={{ position: 'absolute', left: 12 * k, top: 150 * k, width: area.w, height: area.h }}>
        <Pile photos={chapter.photos.slice(0, 10)} ctx={ctx} seconds={seconds} from={0.5} gap={0.13} area={area} />
      </View>
      <Rise progress={progress} seconds={seconds} at={0} still={still} from={90} style={{ position: 'absolute', left: 4 * k, top: 92 * k }}><Word {...word} front /></Rise>
      <Rise progress={progress} seconds={seconds} at={1.6} still={still} style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: 128 * k }}>
        <Big size={38 * k} align="center">{chapter.sub}</Big>
      </Rise>
    </>
  );
}

function Type({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, photos } = chapter;
  const words = chapter.big.split(' ');
  const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : words;
  const wide = (w - 40 * k - 16 * k) / 3;
  const tall = Math.min(268 * k, h * 0.33);
  return (
    <>
      {photos.slice(0, 3).map((p, i) => (
        <Shape key={p.id} photo={p} kind={['pill', 'arch', 'pill'][i]} w={wide} h={tall - (i === 1 ? 0 : 34 * k)} at={0.1 + i * 0.2} i={i} ctx={ctx} seconds={seconds} style={{ left: photos.length < 3 ? w / 2 + (i - photos.length / 2) * (wide + 8 * k) : 20 * k + i * (wide + 8 * k), top: 90 * k + [34, 0, 16][i] * k }} />
      ))}
      <View style={{ position: 'absolute', left: 20 * k, right: 20 * k, top: 98 * k + tall }}>
        <Rise progress={progress} seconds={seconds} at={0.5} still={still}><Text style={[s.tag, { fontSize: 16 * k, lineHeight: 20 * k, paddingHorizontal: 12 * k, paddingVertical: 5 * k, borderRadius: 16 * k, marginBottom: 8 * k }]}>Your photo personality</Text></Rise>
        {lines.map((l, i) => <Rise key={l} progress={progress} seconds={seconds} at={0.9 + i * 0.25} still={still}><Word width={w - 40 * k} max={92 * k} align="left">{l}</Word></Rise>)}
        <Rise progress={progress} seconds={seconds} at={1.6} still={still}><Text style={[s.fact, { fontSize: 18 * k, lineHeight: 23 * k, marginTop: 12 * k }]}>{chapter.say}</Text></Rise>
        <View style={[s.bars, { height: 58 * k, marginTop: 12 * k, gap: 4 * k }]}>
          {chapter.hours.map((b, i) => (
            <Animated.View key={i} style={{ flex: 1, height: Math.max(10 * k, b.v * 58 * k), borderRadius: 8 * k, backgroundColor: b.on ? '#ffd84a' : 'rgba(255,245,228,0.42)', transformOrigin: 'bottom', transform: [{ scaleY: still ? 1 : track(progress, seconds, 1.7 + i * 0.025, 2.3 + i * 0.025, 0.02, 1) }] }} />
          ))}
        </View>
        <View style={s.hours}>{['12 AM', '6 AM', '12 PM', '6 PM', '11 PM'].map((t) => <Text key={t} style={[s.hour, { fontSize: 13 * k }]}>{t}</Text>)}</View>
      </View>
    </>
  );
}

const STICKERS = [['#ffd84a', -4], ['#ff9cc8', 3], ['#a9d6ff', 3], ['#c3e565', -3]];
const CUTS = ['arch', 'circle', 'leaf', 'soft', 'circle', 'soft', 'arch', 'leaf', 'soft', 'leaf', 'circle', 'arch'];
function Recap({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds } = chapter;
  const left = 20 * k;
  const gap = 6 * k;
  const n = Math.min(12, chapter.photos.length);
  const across = n < 8 && n > 2 ? 3 : 4;
  const size = (w - left * 2 - gap * (across - 1)) / across;
  const top = 164 * k;
  // Only full rows, unless there is just one.
  const photos = chapter.photos.slice(0, n > across ? n - (n % across) : n);
  const word = { width: w - 8 * k, max: 200 * k, children: chapter.big };
  const under = top + Math.ceil(photos.length / across) * (size + gap);
  return (
    <>
      <Rise progress={progress} seconds={seconds} at={0} still={still} style={{ position: 'absolute', left: 4 * k, top: 82 * k }}><Word {...word} /></Rise>
      {photos.map((p, i) => <Shape key={p.id} photo={p} kind={CUTS[i]} w={size} h={size} at={0.25 + i * 0.08} i={i} ctx={ctx} seconds={seconds} style={{ borderWidth: 3 * k, left: left + (i % across) * (size + gap), top: top + Math.floor(i / across) * (size + gap) }} />)}
      <Rise progress={progress} seconds={seconds} at={0} still={still} style={{ position: 'absolute', left: 4 * k, top: 82 * k }}><Word {...word} front /></Rise>
      <View style={[s.stickers, { top: under - 8 * k, height: h - under - 134 * k, paddingHorizontal: 14 * k, rowGap: 8 * k, columnGap: 8 * k }]}>
        {chapter.cells.map(([name, value], i) => (
          <Animated.View key={name} style={{ width: (w - 36 * k) / 2, alignItems: 'center', opacity: track(progress, seconds, 1.4 + i * 0.22, 1.5 + i * 0.22, 0, 1), transform: [{ scale: still ? 1 : track(progress, seconds, 1.4 + i * 0.22, 1.8 + i * 0.22, 1.7, 1, EASE.drop) }] }}>
            <Sticker label={name} value={value} color={STICKERS[i][0]} tilt={STICKERS[i][1]} k={k} size={Math.min(28, 214 / value.length)} />
          </Animated.View>
        ))}
      </View>
      <Rise progress={progress} seconds={seconds} at={2.5} still={still} style={{ position: 'absolute', left: 0, right: 0, bottom: 112 * k }}><Text style={[s.fact, s.middle, { fontSize: 16 * k }]}>{chapter.foot}</Text></Rise>
    </>
  );
}

const fade = (ctx, seconds, from, to) => {
  const a = track(ctx.progress, seconds, from, from + 0.35, 0, 1);
  return to ? Animated.multiply(a, track(ctx.progress, seconds, to, to + 0.35, 1, 0)) : a;
};

function Card({ photo, label, ctx, seconds, at, tilt, style, width }) {
  const { k, still, progress } = ctx;
  return (
    <Animated.View style={[s.print, { padding: 6 * k, borderRadius: 6 * k, width, height: width * 1.25 + (label ? 36 * k : 0), opacity: track(progress, seconds, at, at + 0.15, 0, 1), transform: [{ rotate: `${tilt}deg` }, { scale: still ? 1 : track(progress, seconds, at, at + 0.5, 1.5, 1, EASE.drop) }] }, style]}>
      <Dated photo={photo} size={width} style={{ width: '100%', height: width * 1.25 - 12 * k }}>{inside(photo, ctx, 2 * k)}</Dated>
      {label && <Text numberOfLines={1} style={[s.label, { fontSize: 21 * k, lineHeight: 34 * k }]}>{label}</Text>}
    </Animated.View>
  );
}

// Every attempt lands on a contact sheet, then the keeper takes over.
function Retake({ chapter, ctx }) {
  const { w, k, progress, still } = ctx;
  const { seconds, photos, tries } = chapter;
  const start = 1;
  const span = 3;
  const time = (i) => start + span * (i / (photos.length - 1)) ** 0.62;
  const take = useMoment(ctx, seconds, (t) => { let n = 0; while (n < photos.length && t >= time(n)) n++; return Math.max(1, Math.round((n / photos.length) * tries)); });
  const columns = photos.length > 12 ? 5 : photos.length > 6 ? 4 : 3;
  const size = (w + 16 * k) / columns - 7 * k;
  const rows = Array.from({ length: Math.ceil(photos.length / columns) }, (_, r) => photos.slice(r * columns, (r + 1) * columns));
  const done = start + span + 0.35;
  return (
    <>
      <Rise progress={progress} seconds={seconds} at={0} still={still} style={{ position: 'absolute', left: 24 * k, right: 20 * k, top: 82 * k }}>
        <Big size={38 * k}>{'You really\nwanted this one'}</Big>
      </Rise>
      <Animated.View style={{ position: 'absolute', left: -8 * k, top: 186 * k, gap: 5 * k, opacity: track(progress, seconds, done, done + 0.4, 1, 0.34) }}>
        {rows.map((row, r) => (
          <Film
            key={r} photos={row} frame={[size, size]} k={k} numbers={r * columns + 1}
            render={(p, i) => {
              const at = time(r * columns + i);
              return (
                <Animated.View style={[s.fill, { opacity: track(progress, seconds, at, at + 0.05, 0, 1) }]}>
                  <Photo photo={p} style={s.fill} radius={3 * k} />
                  <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 3 * k, backgroundColor: CREAM, opacity: still ? 0 : track(progress, seconds, at, at + 0.3, 0.95, 0) }]} />
                </Animated.View>
              );
            }}
          />
        ))}
      </Animated.View>
      <Card photo={chapter.keep} ctx={ctx} seconds={seconds} at={done + 0.2} tilt={-4} width={262 * k} style={{ left: (w - 262 * k) / 2, top: 192 * k }} />
      <Animated.View style={{ position: 'absolute', left: 10 * k, bottom: 118 * k, opacity: fade(ctx, seconds, 0.8, done) }}>
        <Word width={w - 20 * k} max={112 * k} like="Take 88">{`Take ${take}`}</Word>
      </Animated.View>
      <Rise progress={progress} seconds={seconds} at={done + 0.7} still={still} style={{ position: 'absolute', left: 24 * k, right: 20 * k, bottom: 126 * k }}>
        <Big size={46 * k} lines={1}>{`${tries} tries later`}</Big>
        <Text style={[s.fact, { fontSize: 19 * k }]}>{`${chapter.when}. Worth it.`}</Text>
      </Rise>
    </>
  );
}

// The last photo before the silence, an empty screen counting days, then the first photo back.
function Gap({ chapter, ctx }) {
  const { w, h, k, progress, still, onLook } = ctx;
  const { seconds, photos, days } = chapter;
  const day = useMoment(ctx, seconds, (t) => Math.max(1, Math.min(days, Math.ceil(((t - 1.9) / 2.3) * days))));
  const look = useMoment(ctx, seconds, (t) => (t > 1.5 && t < 4.6 ? 16 : chapter.look));
  useEffect(() => onLook(look), [look, onLook]);
  const width = 214 * k;
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: still ? fade(ctx, seconds, 0, 1.4) : track(progress, seconds, 1.4, 1.9, 1, 0) }]}>
        <Card photo={photos[0]} label={chapter.from} ctx={ctx} seconds={seconds} at={0.2} tilt={-5} width={width * 1.15} style={{ left: (w - width * 1.15) / 2, top: h * 0.22 }} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: 20 * k, right: 20 * k, top: h * 0.34, opacity: fade(ctx, seconds, 1.9, 4.5) }}>
        <Text style={[s.fact, s.middle, { fontSize: 22 * k, marginBottom: 10 * k }]}>Then you disappeared</Text>
        <Word width={w - 40 * k} max={150 * k} rows={3} like={`Day ${'8'.repeat(String(days).length)}`}>{`Day ${day}`}</Word>
      </Animated.View>
      <Card photo={photos[1]} label={chapter.to} ctx={ctx} seconds={seconds} at={4.8} tilt={4} width={width * 1.15} style={{ left: (w - width * 1.15) / 2, top: 128 * k }} />
      <Rise progress={progress} seconds={seconds} at={5.3} still={still} style={{ position: 'absolute', left: 24 * k, right: 20 * k, bottom: 124 * k }}>
        <Big size={42 * k}>{`${days} days,\nnot one photo`}</Big>
        <Text style={[s.fact, { fontSize: 19 * k }]}>Welcome back</Text>
      </Rise>
    </>
  );
}

function Ends({ chapter, ctx }) {
  const { h, k, progress, still } = ctx;
  const { seconds, photos, labels } = chapter;
  const width = 196 * k;
  const words = (text, at, style) => (
    <Rise progress={progress} seconds={seconds} at={at} still={still} style={[{ position: 'absolute' }, style]}>
      <Big size={35 * k} align={style.right ? 'right' : 'left'}>{text}</Big>
    </Rise>
  );
  return (
    <>
      <Card photo={photos[0]} label={labels[0]} ctx={ctx} seconds={seconds} at={0.5} tilt={-6} width={width} style={{ left: 22 * k, top: 92 * k }} />
      {words('How it\nstarted', 0.1, { right: 12 * k, top: 170 * k })}
      <Card photo={photos[1]} label={labels[1]} ctx={ctx} seconds={seconds} at={2.3} tilt={5} width={width} style={{ right: 22 * k, top: h - 432 * k }} />
      {words("How it's\ngoing", 1.9, { left: 20 * k, top: h - 330 * k })}
    </>
  );
}

// The finale. The clock runs through one day while photos from the whole year appear at the time
// they were really taken, then everything becomes a 24-hour clock made of photos.
function OneDay({ chapter, ctx }) {
  const { w, h, k, progress, still, onLook } = ctx;
  const { seconds, shots, ring } = chapter;
  const last = shots.length - 1;
  const at = useMoment(ctx, seconds, (t) => { let i = 0; while (i < last && t >= shots[i + 1].at) i++; return i; });
  const minute = useMoment(ctx, seconds, (t) => {
    let i = 0;
    while (i < last && t >= shots[i + 1].at) i++;
    if (i === last || t < shots[0].at) return shots[i].minute;
    // Rush to the next photo's time, then rest on it for a moment.
    const part = Math.max(0, ((t - shots[i].at) / (shots[i + 1].at - shots[i].at) - 0.35) / 0.65);
    return Math.round(shots[i].minute + (shots[i + 1].minute - shots[i].minute) * part);
  });
  // Opens at night, so the first photos bring the morning with them.
  const opening = useMoment(ctx, seconds, (t) => t < 1.7);
  const look = opening ? 15 : lookAt(minute);
  useEffect(() => onLook(look), [look, onLook]);
  const size = 262 * k;
  const left = (w - size) / 2;
  const top = 222 * k;
  const cx = w / 2;
  const cy = 292 * k;
  const thumb = (shots.length > 18 ? 54 : 60) * k;
  const angles = useMemo(() => clockAngles(shots.map((x) => x.minute)), [shots]);
  return (
    <>
      <Animated.View style={[s.center, { top: h * 0.25, opacity: track(progress, seconds, 1.6, 2, 1, 0) }]}>
        <Rise progress={progress} seconds={seconds} at={0} still={still}><Big size={55 * k} align="center">{'Your whole\nyear'}</Big></Rise>
        <Rise progress={progress} seconds={seconds} at={0.7} still={still}><Big size={55 * k} align="center">{'as one\nsingle day'}</Big></Rise>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade(ctx, seconds, 1.9, ring), transform: [{ scale: still ? 1 : track(progress, seconds, ring - 0.1, ring + 0.4, 1, 0.6, EASE.move) }] }]}>
        {shots.map((x, i) => i >= at - 3 && i <= at + 1 && (
          <Card key={x.photo.id} photo={x.photo} ctx={ctx} seconds={seconds} at={x.at} tilt={TILT[i % 10] * 0.6} width={size} style={{ left, top }} />
        ))}
        <View style={{ position: 'absolute', left: 14 * k, top: 92 * k }}><ClockText minute={(minute + 300) % 1440} width={w - 28 * k} /></View>
        <Text style={[s.fact, s.middle, { position: 'absolute', left: 0, right: 0, top: top + size * 1.25 + 26 * k, fontSize: 22 * k }]}>{shots[at].when}</Text>
      </Animated.View>
      {shots.map((x, i) => {
        const angle = angles[i];
        const far = (i % 2 ? 113 : 159) * k;
        const go = ring + 0.25 + i * 0.05;
        return (
          <Animated.View key={x.photo.id} style={{ position: 'absolute', left: cx - thumb / 2, top: cy - thumb / 2, opacity: track(progress, seconds, go, go + 0.15, 0, 1), transform: [
            { translateX: still ? Math.cos(angle) * far : track(progress, seconds, go, go + 0.6, 0, Math.cos(angle) * far, EASE.drop) },
            { translateY: still ? Math.sin(angle) * far : track(progress, seconds, go, go + 0.6, 0, Math.sin(angle) * far, EASE.drop) },
          ] }}>
            <Photo photo={x.photo} style={{ width: thumb, height: thumb, borderWidth: 2, borderColor: CREAM }} radius={thumb / 2} />
          </Animated.View>
        );
      })}
      {[['midnight', 0, -1], ['6 AM', 1, 0], ['noon', 0, 1], ['6 PM', -1, 0]].map(([name, x, y]) => (
        <Animated.Text key={name} style={[s.fact, s.middle, { position: 'absolute', width: 80 * k, left: cx - 40 * k + x * 54 * k, top: cy - 10 * k + y * 66 * k, fontSize: 14 * k, lineHeight: 20 * k, opacity: track(progress, seconds, ring + 1.5, ring + 2, 0, 1) }]}>{name}</Animated.Text>
      ))}
      <Rise progress={progress} seconds={seconds} at={ring + 1.9} still={still} style={[s.center, { top: 526 * k }]}>
        <Big size={34 * k} align="center">{`${chapter.days} days.`}</Big>
      </Rise>
      <Rise progress={progress} seconds={seconds} at={ring + 2.5} still={still} style={{ position: 'absolute', left: 16 * k, top: 562 * k }}>
        <Word width={w - 32 * k} max={96 * k}>One day.</Word>
      </Rise>
    </>
  );
}

// Every month's video in one fast cut. The next clip loads behind the one that is playing.
function Motion({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, moving, from, each } = chapter;
  const last = moving.length - 1;
  const at = useMoment(ctx, seconds, (t) => Math.max(-1, Math.min(last, Math.floor((t - from) / each))));
  return (
    <>
      <Animated.View style={[s.center, { top: h * 0.3, opacity: track(progress, seconds, from - 0.3, from, 1, 0) }]}>
        <Rise progress={progress} seconds={seconds} at={0} still={still}><Big size={66 * k} align="center">{'And now,\nit moves'}</Big></Rise>
      </Animated.View>
      {moving.map(({ clip }, i) => i >= at - 1 && i <= at + 1 && (
        <View key={clip.id} style={[StyleSheet.absoluteFill, { opacity: i <= at ? 1 : 0 }]}>
          <Clip clip={clip} play={ctx.playing && i === at} style={s.fill} />
        </View>
      ))}
      {at >= 0 && (
        <Svg width={w} height={h * 0.5} style={{ position: 'absolute', left: 0, bottom: 0 }}>
          <Defs><LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0c0c0b" stopOpacity="0" /><Stop offset="0.75" stopColor="#0c0c0b" stopOpacity="0.68" /></LinearGradient></Defs>
          <Rect width={w} height={h * 0.5} fill="url(#shade)" />
        </Svg>
      )}
      {at >= 0 && (
        <View style={{ position: 'absolute', left: 6 * k, bottom: 124 * k }}>
          <Word width={w - 12 * k} max={150 * k}>{moving[at].month}</Word>
        </View>
      )}
    </>
  );
}

// The week as seven strips of film. Days without a photo stay unexposed.
function Days({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, days } = chapter;
  const top = 178 * k;
  const row = (h - top - 118 * k) / 7;
  const edge = 9.5;
  const tall = row - 6 * k - edge * 2 * k;
  const wide = tall * 1.32;
  const left = 74 * k;
  const frames = Math.ceil((w - left) / (wide + 7 * k)) + 1;
  return (
    <>
      <Rise progress={progress} seconds={seconds} at={0} still={still} style={{ position: 'absolute', left: 10 * k, top: 88 * k }}><Word width={w - 20 * k} max={120 * k}>Day by day</Word></Rise>
      {days.map((d, i) => {
        const at = 0.5 + i * 0.34;
        return (
          <View key={d.name} style={{ position: 'absolute', left: 0, right: 0, top: top + i * row, height: row }}>
            <Animated.View style={{ position: 'absolute', left, top: 3 * k, boxShadow: '0 6px 14px rgba(0,0,0,0.26)', opacity: track(progress, seconds, at, at + 0.1, 0, 1), transform: [{ translateX: still ? 0 : track(progress, seconds, at, at + 0.9, w, 0) }] }}>
              <Film photos={Array.from({ length: frames }, (_, n) => d.photos[n] ?? null)} frame={[wide, tall]} k={k} edge={edge} numbers={0} />
            </Animated.View>
            <Rise progress={progress} seconds={seconds} at={at} still={still} from={10} style={{ position: 'absolute', left: 14 * k, top: 0, bottom: 0, justifyContent: 'center' }}>
              <Big size={23 * k} style={{ opacity: d.count ? 1 : 0.62 }}>{d.name}</Big>
            </Rise>
            {d.count > 0 && (
              <Animated.View style={[s.count, { right: 12 * k, top: row / 2 - 14 * k, height: 28 * k, minWidth: 28 * k, borderRadius: 14 * k, paddingHorizontal: 8 * k, transform: [{ scale: still ? 1 : track(progress, seconds, at + 0.6, at + 0.95, 0, 1, EASE.drop) }] }]}>
                <Text accessibilityLabel={`${d.count} photos`} style={[s.countText, { fontSize: 15 * k, lineHeight: 19 * k }]}>{d.count}</Text>
              </Animated.View>
            )}
          </View>
        );
      })}
    </>
  );
}

// The last photo of the latest night, with the clock running up to it.
function Late({ chapter, ctx }) {
  const { w, h, k, progress, still } = ctx;
  const { seconds, photos, minute } = chapter;
  const shown = useMoment(ctx, seconds, (t) => (minute - Math.round(200 * (1 - Math.min(1, t / 1.5)) ** 3) + 1440) % 1440);
  const width = Math.min(276 * k, (h - 400 * k) / 1.25);
  return (
    <>
      <View style={{ position: 'absolute', left: 14 * k, top: 96 * k }}><ClockText minute={shown} width={w - 28 * k} /></View>
      <Card photo={photos[0]} ctx={ctx} seconds={seconds} at={1.3} tilt={-4} width={width} style={{ left: (w - width) / 2, top: 186 * k }} />
      <Rise progress={progress} seconds={seconds} at={1.9} still={still} style={{ position: 'absolute', left: 24 * k, right: 20 * k, bottom: 124 * k }}>
        <Big size={38 * k} lines={1}>Still going</Big>
        <Text style={[s.fact, { fontSize: 18 * k }]}>{chapter.when}</Text>
      </Rise>
    </>
  );
}

const VIEWS = { twins: Twins, race: Race, days: Days, late: Late, intro: Intro, month: Month, motion: Motion, retake: Retake, gap: Gap, type: Type, ends: Ends, oneday: OneDay, recap: Recap };
export default function Chapter(props) {
  const View_ = VIEWS[props.chapter.type];
  return <View_ {...props} />;
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  print: { position: 'absolute', backgroundColor: '#fffaf0', boxShadow: '0 2px 3px rgba(0,0,0,0.25), 0 12px 26px rgba(0,0,0,0.34)' },
  shape: { position: 'absolute', overflow: 'hidden', borderColor: CREAM, backgroundColor: '#2a201c', boxShadow: '0 10px 24px rgba(0,0,0,0.32)' },
  fact: { fontFamily: BODY, color: CREAM, textShadow: '0 1px 8px rgba(0,0,0,0.45)' },
  tag: { alignSelf: 'flex-start', overflow: 'hidden', fontFamily: BODY_BOLD, color: INK, backgroundColor: '#ffd84a', transform: [{ rotate: '-2deg' }] },
  count: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffd84a' },
  countText: { fontFamily: BODY_BOLD, color: INK },
  middle: { textAlign: 'center' },
  label: { fontFamily: HEAVY, color: INK, textAlign: 'center' },
  center: { position: 'absolute', left: 0, right: 0 },
  stickers: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  hours: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  hour: { fontFamily: BODY_BOLD, color: CREAM, textShadow: '0 1px 6px rgba(0,0,0,0.5)' },
});
