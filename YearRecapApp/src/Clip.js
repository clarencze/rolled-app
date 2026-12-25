import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { NATIVE } from './parts';

// Skipping ahead while a clip is starting makes browsers complain. It is harmless, and phones do not do it.
if (!NATIVE && typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (e) => { if (e.reason?.name === 'AbortError' && /play\(\)/.test(e.reason.message)) e.preventDefault(); });
}

// Plays the best few seconds of a video, silently and on repeat.
export default function Clip({ clip, play, style, radius = 0 }) {
  const { at, length } = clip.moment;
  const player = useVideoPlayer(clip.src, (p) => {
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.timeUpdateEventInterval = 0.1;
  });
  const [ready, setReady] = useState(player.status === 'readyToPlay');

  useEffect(() => {
    const status = player.addListener('statusChange', (e) => { if (e.status === 'readyToPlay') setReady(true); });
    return () => status.remove();
  }, [player]);
  useEffect(() => {
    if (!ready) return undefined;
    const jump = () => player.seekBy(at - player.currentTime);
    jump();
    const time = player.addListener('timeUpdate', (e) => { if (e.currentTime >= at + length) jump(); });
    const end = player.addListener('playToEnd', () => { jump(); player.play(); });
    return () => { time.remove(); end.remove(); };
  }, [player, ready, at, length]);
  useEffect(() => {
    if (!ready) return;
    if (play) player.play();
    else player.pause();
  }, [player, ready, play]);

  return (
    <View style={[style, { borderRadius: radius, overflow: 'hidden', backgroundColor: '#1b1b1a' }]}>
      <VideoView player={player} style={s.video} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} playsInline />
    </View>
  );
}

const s = StyleSheet.create({ video: { width: '100%', height: '100%' } });
