<!doctype html>
<html>
<head>
<meta charset="utf-8">
<!-- "You built a woodpecker" anatomy reel: a pileated woodpecker is designed beat by beat on an old tree in a morning forest.
     Deterministic: window.render(t) draws the frame for time t. Timeline (line starts, words) comes in window.TL. -->
<style>
  @font-face { font-family: 'Archivo'; src: url(/fonts/archivo-black-400-normal.woff2) format('woff2'); }
  html, body { margin: 0; background: #000; overflow: hidden; }
  canvas { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
</style>
<script type="importmap">{"imports": {"three": "/vendor/three/build/three.module.js", "three/addons/": "/vendor/three/examples/jsm/"}}</script>
</head>
<body>
<canvas id="gl" width="1080" height="1920"></canvas>
<canvas id="ui" width="1080" height="1920"></canvas>
<script>window.TL = /*TL*/null;
addEventListener('error', e => { window.renderError = String(e.message || e); });</script>
<script type="module">
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920;
const TL = window.TL;
window.DURATION = TL.end;
const L = (i, a = 0) => (TL.starts[i] ?? 1e6) + a;
const LE = (i, a = 0) => (TL.starts[i] ?? 1e6) + (TL.durs[i] ?? 0) + a;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const inOut = k => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const outC = k => 1 - Math.pow(1 - clamp(k), 3);
const back = k => { k = clamp(k); const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const win = (t, a, b, f = 0.2) => ramp(t, a, a + f) * (1 - ramp(t, b - f, b));
const sst = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer + post ----------
const Q = Number(new URLSearchParams(location.search).get('q') || 0.72);
const RW = Math.round(W * Q), RH = Math.round(H * Q);
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#06080d');
const camera = new THREE.PerspectiveCamera(35, W / H, 0.003, 80);
const rt = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(1); composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 3, aperture: 0.004, maxblur: 0.004 });
composer.addPass(bokeh);
// replace the bokeh gather with a golden-spiral scatter-as-gather (no blocky streaks on fine textures)
{
  const m = bokeh.materialBokeh; const fs = m.fragmentShader; const cut = fs.indexOf('void main()');
  m.fragmentShader = fs.slice(0, cut) + `
  float coc(vec2 uv){ return abs(clamp((focus + getViewZ(getDepth(uv))) * aperture, -maxblur, maxblur)); }
  void main() {
    vec2 asp = vec2(1.0, aspect);
    float r0 = coc(vUv);
    vec4 c0 = texture2D(tColor, vUv);
    vec3 acc = c0.rgb; float ws = 1.0;
    for (int i = 1; i < 48; i++) {
      float fi = float(i); float r = sqrt(fi / 48.0) * maxblur; float a = fi * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * asp;
      float cs = coc(uv);
      float w = smoothstep(r - 0.0006, r + 0.0006, cs) * mix(1.0, smoothstep(r - 0.0006, r + 0.0006, r0 + 0.0008), 0.5);
      acc += texture2D(tColor, uv).rgb * w; ws += w;
    }
    gl_FragColor = vec4(acc / ws, c0.a);
  }`;
  m.needsUpdate = true;
}
const bloom = new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), 0.35, 0.5, 0.92);
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrey: { value: 0 }, uWipe: { value: -1 }, uVig: { value: 0.55 }, uExpo: { value: 1 }, uRed: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uGrey, uWipe, uVig, uExpo, uRed; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 d = vUv-0.5; float r = length(d*vec2(0.62,1.));
    vec2 ca = d*0.0025;
    vec3 c = vec3(texture2D(tDiffuse, vUv+ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv-ca).b) * uExpo;
    // "your eyes at night": grey and dark left of the wipe line
    float side = step(vUv.x, uWipe);
    float g = dot(c, vec3(0.3,0.59,0.11));
    vec3 human = vec3(g*0.22) + (h(vUv*vec2(731.,1311.)+uTime)-0.5)*0.05;
    c = mix(c, human, max(uGrey, side));
    c = mix(c, vec3(c.r*1.2+0.08, c.g*0.35, c.b*0.35), uRed*(0.5+0.5*smoothstep(0.2,0.7,r)));
    c *= 1.0 - uVig*smoothstep(0.25, 0.85, r);
    c += (h(vUv*vec2(1080.,1920.)+fract(uTime*7.3))-0.5)*0.035;
    gl_FragColor = vec4(c,1.); }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

