// The glowing background: slow map-like shapes with film grain, in a different set of colors for each chapter.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GLView } from 'expo-gl';

export const LOOKS_HEX = [
  ['#151718', '#1f4f8f', '#7f9dff', '#c9b8ff', '#f1fbff'], ['#181517', '#8a1f4d', '#ff5f8a', '#ffb0c8', '#fff0f4'],
  ['#161815', '#3f7a35', '#a9c93f', '#ffd1e2', '#fdf6e6'], ['#151718', '#17707c', '#4fc9b4', '#ffe08a', '#fffbe6'],
  ['#171518', '#6a3aa8', '#c07bff', '#ffa3c9', '#fff1e4'], ['#181614', '#b5481c', '#ffa02e', '#ffe07a', '#fffbe8'],
  ['#171519', '#1d6b5a', '#ff6c5c', '#988dff', '#d3f5ff'], ['#151818', '#0f6f86', '#33c3d6', '#ffb27a', '#fff2dc'],
  ['#181514', '#a33a24', '#f79a2e', '#ff9fb4', '#ffe9d2'], ['#171319', '#5a2b8c', '#ff6f24', '#ffb65e', '#fbe6d6'],
  ['#151619', '#2a2bd0', '#8b86ff', '#86a52e', '#d6f3dd'], ['#181515', '#8f1d24', '#ff5147', '#4fae6a', '#fff0cf'],
  // Morning, noon, sunset and night, then almost nothing.
  ['#1a1719', '#8c5a7c', '#f59a8a', '#ffd2a0', '#fff4dc'], ['#12202a', '#14789c', '#3fc0e0', '#ffe27a', '#fffbe6'],
  ['#1a1216', '#8a2440', '#ff5f3a', '#ffae3d', '#ffe9b0'], ['#0e0f18', '#1c2266', '#4a3fc0', '#a05ce0', '#ffb0e0'],
  ['#0d0d0e', '#111114', '#191a22', '#232532', '#2c2f40'],
];
const LOOKS = LOOKS_HEX.map((c) => c.flatMap((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;uniform vec2 r;uniform float t,s;uniform vec3 c[5];
float g(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(g(i),g(i+vec2(1.,0.)),f.x),mix(g(i+vec2(0.,1.)),g(i+1.),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/r,q=(u-.5)*r/min(r.x,r.y)+s;
vec2 w=vec2(n(q*1.1+vec2(t*.09,3.)),n(q*1.1+vec2(7.,-t*.08)))-.5;
vec2 e=vec2(q.x*.8+q.y*.55,q.y*1.25-q.x*.5);
float v=n(e*1.05+w*2.4+vec2(t*.05,-t*.04))*.82+n(e*2.3-w*1.6-t*.05)*.2;
v+=.05*sin(v*17.-t*.5)-.075-(1.-smoothstep(.16,.46,u.y))*.2-smoothstep(.6,.8,u.y)*.07;
vec3 o=mix(c[0],c[1],smoothstep(.36,.54,v));o=mix(o,c[2],smoothstep(.53,.65,v));o=mix(o,c[3],smoothstep(.65,.77,v));o=mix(o,c[4],smoothstep(.78,.93,v));
o+=(g(gl_FragCoord.xy+floor(fract(t)*24.)*7.)-.5)*.09;o*=mix(.47,1.,smoothstep(.3,.53,u.y));gl_FragColor=vec4(o,1.);}`;

// Drawn at a fraction of the size and stretched, so older phones only fill a small picture.
const SHRINK = 2;

export default function Terrain({ look, width, height, still }) {
  const live = useRef({ look, still, alive: true, frame: 0 });
  useEffect(() => {
    live.current.look = look;
    live.current.still = still;
  }, [look, still]);
  useEffect(() => {
    const state = live.current;
    state.alive = true;
    return () => {
      state.alive = false;
      cancelAnimationFrame(state.frame);
    };
  }, []);

  const start = (gl) => {
    const state = live.current;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const at = Object.fromEntries(['r', 't', 's', 'c'].map((k) => [k, gl.getUniformLocation(program, k)]));
    let colors = LOOKS[state.look].slice();
    let time = 4;
    let rush = 0;
    let shown = state.look;
    let before = 0;
    const draw = (now) => {
      if (!state.alive) return;
      state.frame = requestAnimationFrame(draw);
      const dt = Math.max(0, Math.min(0.1, (now - before) / 1000));
      if (before && dt < 0.03) return;
      before = now;
      if (shown !== state.look) {
        shown = state.look;
        rush = 1;
      }
      rush = Math.max(0, rush - dt);
      time += state.still ? 0 : dt * (1 + rush * 6);
      const target = LOOKS[state.look];
      colors = colors.map((v, i) => v + (target[i] - v) * (state.still ? 1 : Math.min(1, dt * 3.5)));
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(at.r, gl.drawingBufferWidth, gl.drawingBufferHeight);
      // Sways around the best-looking spot. Left to drift, it can wander off into nearly all black.
      gl.uniform1f(at.t, 4 + 2.6 * Math.sin((time - 4) * 0.32));
      gl.uniform1f(at.s, 2.3);
      gl.uniform3fv(at.c, new Float32Array(colors));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.flush();
      gl.endFrameEXP();
    };
    state.frame = requestAnimationFrame(draw);
  };

  const w = Math.ceil(width / SHRINK);
  const h = Math.ceil(height / SHRINK);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <GLView
        style={{ position: 'absolute', width: w, height: h, left: (width - w) / 2, top: (height - h) / 2, transform: [{ scale: SHRINK + 0.02 }] }}
        onContextCreate={start}
      />
    </View>
  );
}
