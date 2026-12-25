// The start screen: two strips of film that never stop rolling past each other.
import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { demoReel } from './demo';
import { Film, NATIVE } from './parts';

function Strip({ photos, frame, k, still, back, seconds, style, numbers }) {
  const [roll] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return undefined;
    const run = Animated.loop(Animated.timing(roll, { toValue: 1, duration: seconds * 1000, easing: Easing.linear, useNativeDriver: NATIVE }));
    run.start();
    return () => run.stop();
  }, [roll, still, seconds]);
  const once = (frame[0] + 7 * k) * photos.length;
  return (
    <Animated.View style={[{ position: 'absolute', boxShadow: '0 12px 26px rgba(0,0,0,0.32)', transform: [{ rotate: '-9deg' }, { translateX: roll.interpolate({ inputRange: [0, 1], outputRange: back ? [-once, 0] : [0, -once] }) }] }, style]}>
      <Film photos={[...photos, ...photos]} frame={frame} k={k} numbers={numbers} />
    </Animated.View>
  );
}

export default function Reel({ w, k, still, top }) {
  const half = demoReel.length / 2;
  return (
    <>
      <Strip photos={demoReel.slice(0, half)} frame={[122 * k, 150 * k]} k={k} still={still} seconds={34} numbers={1} style={{ left: -w * 0.2, top }} />
      <Strip photos={demoReel.slice(half)} frame={[122 * k, 122 * k]} k={k} still={still} back seconds={42} numbers={13} style={{ left: -w * 0.2, top: top + 196 * k }} />
    </>
  );
}
