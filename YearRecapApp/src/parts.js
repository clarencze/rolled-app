import { useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

export const HEAVY = 'Shrikhand_400Regular';
export const BODY = 'Gabarito_600SemiBold';
export const BODY_BOLD = 'Gabarito_800ExtraBold';
export const CREAM = '#fff5e4';
export const INK = '#1d1512';
export const AMBER = '#ff9a3c';
export const NATIVE = Platform.OS !== 'web';
export const GLASS_LINE = 'rgba(255,245,228,0.3)';

export const EASE = {
  out: Easing.out(Easing.cubic),
  drop: Easing.out(Easing.back(1.25)),
  move: Easing.inOut(Easing.cubic),
};

// Everything on a chapter follows one progress value (0 to 1), so pausing and skipping stay in step.
// Native animations cannot take an easing here, so the curve is sampled into steps.
export function track(progress, seconds, start, end, from, to, ease = EASE.out) {
  const steps = 10;
  const at = (i) => Math.min(0.999, start / seconds) + ((Math.min(0.9999, end / seconds) - Math.min(0.999, start / seconds)) * i) / steps;
  return progress.interpolate({
    inputRange: Array.from({ length: steps + 1 }, (_, i) => at(i)),
    outputRange: Array.from({ length: steps + 1 }, (_, i) => from + (to - from) * ease(i / steps)),
    extrapolate: 'clamp',
  });
}

export function Rise({ progress, seconds, at, still, from = 26, children, style }) {
  const move = useMemo(() => ({
    opacity: track(progress, seconds, at, at + 0.45, 0, 1),
    transform: [{ translateY: still ? 0 : track(progress, seconds, at, at + 0.55, from, 0) }],
  }), [progress, seconds, at, still, from]);
  return <Animated.View style={[style, move]}>{children}</Animated.View>;
}

// Big poster letters, sized to fit the width they are given. "rows" repeats the word down the screen, like
// frames on a roll: the first is solid, the rest are outlines. "front" draws only the outline of the first,
// to lay over photos so the word seems to run through them.
// "like" keeps the size steady while the text changes, such as a counter.
const LEAD = 0.82;
export function Word({ children, width, max, like, align = 'center', rows = 1, tall = 0, front, color = CREAM }) {
  const [measured, setMeasured] = useState(0);
  const size = measured ? Math.min(max, (width - 6) / (measured / 100 + 0.14)) : 0;
  const count = tall && size ? Math.max(1, Math.min(4, Math.round(tall / (size * LEAD)))) : rows;
  const stroke = Math.max(1.6, size / 62);
  const x = align === 'center' ? width / 2 - size * 0.02 : size * 0.08;
  return (
    <View accessible={!front} aria-hidden={front || undefined} accessibilityRole={front ? undefined : 'header'} accessibilityLabel={front ? undefined : String(children)} style={{ width, height: (size || max) * (0.78 + LEAD * (count - 1)) }}>
      <View pointerEvents="none" aria-hidden style={s.measure}>
        <Text style={s.measureText} onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}>{like ?? children}</Text>
      </View>
      {size > 0 && (
        <Svg width={width} height={size * (1 + LEAD * (count - 1))} style={s.svg}>
          {Array.from({ length: front ? 1 : count }, (_, i) => (
            <SvgText
              key={i} x={x} y={size * (0.72 + LEAD * i)} textAnchor={align === 'center' ? 'middle' : 'start'} fontFamily={HEAVY} fontSize={size}
              fill={front || i ? 'none' : color} stroke={color} strokeWidth={front || i ? stroke : 0} strokeLinejoin="round" opacity={i ? 0.75 - i * 0.12 : 1}
            >
              {String(children)}
            </SvgText>
          ))}
        </Svg>
      )}
    </View>
  );
}

// Display text that wraps. The padding keeps the tall, leaning letters from being cut off on iPhone.
export function Big({ children, size, align = 'left', color = CREAM, style, lines }) {
  return (
    <Text numberOfLines={lines} adjustsFontSizeToFit={!!lines} style={[{ fontFamily: HEAVY, fontSize: size, lineHeight: size * 0.98, paddingTop: size * 0.12, paddingBottom: size * 0.1, paddingHorizontal: size * 0.08, marginLeft: align === 'left' ? -size * 0.06 : 0, color, textAlign: align, textShadow: '0 2px 14px rgba(0,0,0,0.3)' }, style]}>
      {children}
    </Text>
  );
}

// Splits a long title into two lines of similar length, so no word is left alone.
export function balance(text, limit = 22) {
  if (text.length <= limit) return text;
  const cuts = [...text.matchAll(/ /g)].map((m) => m.index);
  const cut = cuts.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0];
  return `${text.slice(0, cut)}\n${text.slice(cut + 1)}`;
}

// A running clock. Every character has a fixed place, so the numbers do not wobble.
const SLOT = { ':': 0.34, ' ': 0.12, A: 0.7, P: 0.69, M: 1.04 };
export function ClockText({ minute, width }) {
  const h = Math.floor(minute / 60);
  const text = `${h % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const size = width / 5.16;
  const slot = (c) => (SLOT[c] ?? 0.74) * size;
  let x = (width - [...text].reduce((sum, c) => sum + slot(c), 0)) / 2;
  return (
    <View accessible accessibilityLabel={text}><Svg width={width} height={size * 0.95}>
      {[...text].map((c, i) => {
        const middle = x + slot(c) / 2;
        x += slot(c);
        return c === ' ' ? null : <SvgText key={i} x={middle} y={size * 0.78} textAnchor="middle" fontFamily={HEAVY} fontSize={size} fill={CREAM}>{c}</SvgText>;
      })}
    </Svg></View>
  );
}

// The orange date an old digital camera burns into the corner, drawn segment by segment.
const LIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const SEGMENT = { a: [1, 0, 7, 0], b: [8, 1, 8, 7], c: [8, 9, 8, 15], d: [1, 16, 7, 16], e: [0, 9, 0, 15], f: [0, 1, 0, 7], g: [1, 8, 7, 8] };
export function Stamp({ time, height, style }) {
  const [path, width] = useMemo(() => {
    const d = new Date(time);
    let x = 0;
    let out = '';
    const lean = (px, py) => `${(px + (16 - py) * 0.12).toFixed(2)} ${py}`;
    for (const c of `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`) {
      if (c === ' ') x += 7;
      else if (c === "'") { out += `M${lean(x, 0)}L${lean(x, 4)}`; x += 4; }
      else {
        for (const key of LIT[c]) { const [a, b, e, f] = SEGMENT[key]; out += `M${lean(x + a, b)}L${lean(x + e, f)}`; }
        x += 12.5;
      }
    }
    return [out, x];
  }, [time]);
  return (
    <View pointerEvents="none" aria-hidden style={style}>
      <Svg width={(height * (width + 4)) / 20} height={height} viewBox={`-2 -2 ${width + 4} 20`}>
        <Path d={path} stroke="#ff4d12" strokeOpacity={0.45} strokeWidth={4.6} strokeLinecap="round" fill="none" />
        <Path d={path} stroke="#ffb04a" strokeWidth={2} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
}

// A photo with its date in the corner.
export function Dated({ photo, style, radius, size, children }) {
  return (
    <View style={style}>
      {children ?? <Photo photo={photo} style={s.fill} radius={radius} />}
      {photo?.time && size > 80 ? <Stamp time={photo.time} height={Math.max(9, size * 0.075)} style={{ position: 'absolute', right: size * 0.06, bottom: size * 0.055 }} /> : null}
    </View>
  );
}

// A strip of real film: the sprocket holes are cut out, so the background shows through them.
// "render" draws what is in a frame.
// A frame without a photo stays unexposed.
export function Film({ photos, frame, k, numbers = 1, render, edge: rim = 17 }) {
  const [w, h] = frame;
  const edge = rim * k;
  const gap = 7 * k;
  const step = w + gap;
  const long = step * photos.length;
  const tall = h + edge * 2;
  const holes = useMemo(() => {
    const u = (k * rim) / 17;
    const [hw, hh, r] = [8 * u, 6.5 * u, 1.8 * u];
    const pitch = step / Math.max(3, Math.round(step / (17 * u)));
    const hole = (x, y) => `M${x + r} ${y}h${hw - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${hh - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}h${-(hw - r * 2)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(hh - r * 2)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
    let d = `M0 0H${long}V${tall}H0z`;
    for (let x = pitch / 2 - hw / 2; x < long - hw / 2; x += pitch) d += hole(x, 5 * u) + hole(x, tall - 5 * u - hh);
    return d;
  }, [k, rim, step, long, tall]);
  return (
    <View style={{ width: long, height: tall }}>
      <Svg width={long} height={tall} style={StyleSheet.absoluteFill}><Path d={holes} fill="#1a0f0b" fillRule="evenodd" /></Svg>
      {photos.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: i * step + gap / 2, top: edge, width: w, height: h }}>
          {p ? <Dated photo={p} size={Math.min(w, h)} radius={3 * k} style={s.fill}>{render?.(p, i)}</Dated> : <View style={[s.fill, { borderRadius: 3 * k, backgroundColor: '#3a2519' }]} />}
          {numbers ? <Text aria-hidden style={[s.edge, { fontSize: 7 * k, lineHeight: 9 * k, bottom: -edge + 0.5 * k, left: 2 * k }]}>{`${numbers + i}`}</Text> : null}
        </View>
      ))}
    </View>
  );
}

// A die-cut sticker with one fact on it.
export function Sticker({ label, value, color, ink = INK, tilt = 0, k, size = 30 }) {
  return (
    <View style={{ transform: [{ rotate: `${tilt}deg` }], backgroundColor: color, borderColor: CREAM, borderWidth: 3 * k, borderRadius: 26 * k, paddingHorizontal: 15 * k, paddingTop: 8 * k, paddingBottom: 5 * k, boxShadow: '0 6px 14px rgba(0,0,0,0.32)' }}>
      <Text style={{ fontFamily: BODY, fontSize: 14 * k, lineHeight: 17 * k, color: ink }}>{label}</Text>
      <Big size={size * k} color={ink} style={{ paddingTop: 2 * k, paddingBottom: 2 * k, marginLeft: 0, paddingHorizontal: 2 * k, textShadow: 'none' }}>{value}</Big>
    </View>
  );
}

export function Photo({ photo, style, radius = 14, label }) {
  if (!photo) return <View style={[style, { borderRadius: radius, backgroundColor: '#2a201c' }]} />;
  return (
    <Image
      source={typeof photo.src === 'string' ? { uri: photo.src } : photo.src}
      style={[style, { borderRadius: radius, backgroundColor: '#2a201c' }]}
      contentFit="cover" transition={0} recyclingKey={photo.id} accessibilityLabel={label}
    />
  );
}

// Clear glass with light catching its top edge.
export function Glass({ children, style, radius = 30, strong }) {
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      <BlurView intensity={strong ? 60 : 40} tint="dark" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: GLASS_LINE, backgroundColor: strong ? 'rgba(29,21,18,0.44)' : 'rgba(29,21,18,0.2)', boxShadow: 'inset 0 1.5px 1px rgba(255,245,228,0.5), inset 0 -8px 14px rgba(255,245,228,0.07)' }]} />
      {children}
    </View>
  );
}

const ICONS = {
  home: 'M10 2.200 1.800 9.400l1.300 1.500L4 10.100V17.500h4.600v-5h2.800v5H16v-7.400l.9.800 1.300-1.500z',
  close: 'M4.6 3.2 10 8.6l5.4-5.4 1.4 1.4L11.4 10l5.4 5.4-1.4 1.400L10 11.400l-5.400 5.400-1.400-1.400L8.600 10 3.200 4.600z',
  back: 'M10 4v12L2 10zM18 4v12l-8-6z',
  edit: 'M3 14.200V17h2.800l8.300-8.300-2.800-2.800zM16.700 6.100a1 1 0 0 0 0-1.400l-1.400-1.400a1 1 0 0 0-1.400 0l-1.500 1.500 2.800 2.800z',
  next: 'M10 4v12l8-6zM2 4v12l8-6z',
  pause: 'M4 3h4v14H4zM12 3h4v14h-4z',
  play: 'M5 2.500v15l12-7.500z',
  left: 'M12.900 3 14.600 4.700 9.300 10l5.300 5.300-1.700 1.700L5.900 10z',
  right: 'M7.100 3 5.400 4.700 10.700 10l-5.300 5.300L7.100 17l7-7z',
  down: 'M3 7.100 4.700 5.400 10 10.700l5.300-5.300L17 7.100l-7 7z',
  plus: 'M8.800 3h2.400v5.800H17v2.400h-5.800V17H8.800v-5.800H3V8.800h5.800z',
};
export const Icon = ({ name, size = 20, color = CREAM }) => (
  <Svg width={size} height={size} viewBox="0 0 20 20"><Path d={ICONS[name]} fill={color} /></Svg>
);

const s = StyleSheet.create({
  measure: { position: 'absolute', width: 4000, opacity: 0, left: 0, top: 0 },
  measureText: { fontFamily: HEAVY, fontSize: 100, alignSelf: 'flex-start' },
  svg: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  fill: { width: '100%', height: '100%' },
  edge: { position: 'absolute', fontFamily: BODY_BOLD, color: AMBER },
});
