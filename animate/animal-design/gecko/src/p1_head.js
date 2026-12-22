<!doctype html>
<html>
<head>
<meta charset="utf-8">
<!-- "You built a gecko" anatomy reel: a tokay gecko is designed beat by beat on a night wall under a porch lamp.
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
const L = (i, a = 0) => TL.starts[i] + a;
const LE = (i, a = 0) => TL.starts[i] + TL.durs[i] + a;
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
const camera = new THREE.PerspectiveCamera(35, W / H, 0.01, 400);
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
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrey: { value: 0 }, uWipe: { value: -1 }, uVig: { value: 0.55 }, uExpo: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uGrey, uWipe, uVig, uExpo; varying vec2 vUv;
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
    c *= 1.0 - uVig*smoothstep(0.25, 0.85, r);
    c += (h(vUv*vec2(1080.,1920.)+fract(uTime*7.3))-0.5)*0.035;
    gl_FragColor = vec4(c,1.); }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

// ---------- lights: warm porch lamp + cool moon ----------
const LAMP = V(7.2, 1.25, 1.2);           // bulb position (the wall is the plane y = 0, "up" the wall is +x)
const hemi = new THREE.HemisphereLight('#8e9fc2', '#2a2420', 0.2); scene.add(hemi);
const moon = new THREE.DirectionalLight('#b3c3e8', 0.5); moon.position.set(-6, 9, 8); scene.add(moon, moon.target);
const lampL = new THREE.PointLight('#ffc27a', 22, 0, 1.6); lampL.position.copy(LAMP);
lampL.castShadow = true; lampL.shadow.mapSize.set(2048, 2048); lampL.shadow.bias = -0.0008; lampL.shadow.radius = 4; lampL.shadow.camera.near = 0.05; lampL.shadow.camera.far = 40;
scene.add(lampL);
const key = new THREE.SpotLight('#ffcf9a', 0, 14, 0.6, 0.8, 1.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
const rimL = new THREE.DirectionalLight('#a8c4ff', 0.0); rimL.position.set(-3, 2, -4); scene.add(rimL);

// ---------- shader helpers ----------
const GLSL_NOISE = `
float hash13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=.5; } return s; }
vec4 worley(vec3 p){ vec3 i=floor(p),f=fract(p); float d1=9.,d2=9.; vec3 id=vec3(0);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=hash33(i+g); vec3 r=g+o-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }
  return vec4(sqrt(d1),sqrt(d2),hash13(id),hash13(id+7.1)); }
float sst(float a,float b,float x){ float k=clamp((x-a)/(b-a),0.,1.); return k*k*(3.-2.*k); }
vec3 bumpN(vec3 pos, vec3 n, float h, float sc){ vec3 dpx=dFdx(pos), dpy=dFdy(pos); float dhx=dFdx(h)*sc, dhy=dFdy(h)*sc; vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n - g); }
`;
// patch a standard material: frag code sets col (diffuse), bh (bump height), bs (bump scale), rough, emit
function patchMat(m, key, uniforms, frag, opts = {}) {
  m.userData.u = uniforms;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.type || (typeof v.value === 'number' ? 'float' : v.value.isVector4 ? 'vec4' : v.value.isVector3 ? 'vec3' : v.value.isColor ? 'vec3' : 'vec2')} ${k};`).join('\n');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${decl}\n${opts.attr ? 'attribute vec4 aRest;' : ''}\nvarying vec4 vRest; varying vec3 vWorld;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opts.attr ? 'vRest = aRest;' : 'vRest = vec4(position, 1.0);'}\n${opts.vtx || ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed,1.0)).xyz;`);
    if (!sh.vertexShader.includes('vWorld = (')) sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `vWorld = (modelMatrix * vec4(transformed,1.0)).xyz;\n#include <fog_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${decl}\nvarying vec4 vRest; varying vec3 vWorld;\n${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 col = diffuseColor.rgb; float bh = 0.0, bs = 0.0, rough = roughness, alpha = 1.0; vec3 emit = vec3(0.);\n${frag}\ndiffuseColor.rgb = col; diffuseColor.a *= alpha;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (bs > 0.0) normal = bumpN(-vViewPosition, normal, bh, bs);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emit;');
  };
  return m;
}
const U = v => ({ value: v });

// ---------- the wall (plane y = 0): old painted stucco with stains, cracks and grime ----------
const wallMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 'wall', { uGrimeAmt: U(1) }, `
  vec3 P = vWorld;
  float big = fbm(P*vec3(0.35,1.,0.35));
  float aaW = 1.0 - sst(0.004, 0.02, length(fwidth(P)));
  float grain = mix(0.5, vnoise(P*48.)*0.6 + vnoise(P*130.)*0.4, aaW);
  vec4 w = worley(P*vec3(2.2,1.,2.2));
  float pit = 1.0 - sst(0.0, 0.06, w.x) ;
  col = mix(vec3(0.62,0.58,0.52), vec3(0.78,0.74,0.66), big);
  float streak = fbm(vec3(P.x*0.15, 0., P.z*3.2));
  col *= mix(1.0, 0.62, sst(0.45, 0.75, streak) * uGrimeAmt);
  col = mix(col, vec3(0.33,0.36,0.25), sst(0.62, 0.8, fbm(P*0.7+5.)) * 0.45);
  float crack = 1.0 - sst(0.0, 0.012, abs(fbm(P*vec3(0.9,1.,0.9)+11.) - 0.5) - 0.002);
  crack *= sst(0.4, 0.7, fbm(P*0.5+2.));
  col *= 1.0 - crack*0.55 - pit*0.2;
  col *= 0.9 + grain*0.18;
  bh = grain*0.6 + big*0.5 - crack*1.2 - pit*0.5; bs = 0.035 * mix(0.4, 1.0, aaW);
  rough = 0.92;`);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), wallMat);
wall.rotation.x = -Math.PI / 2; wall.position.set(4, 0, 0); wall.receiveShadow = true; scene.add(wall);
// eave / ceiling corner high above the lamp (the "ceiling" the bugs crawl on)
const eave = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.5, 60), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.8 }));
eave.position.set(12.6, 1.75, 0); eave.receiveShadow = true; eave.castShadow = true; scene.add(eave);
const eaveBoards = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 60), patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }), 'boards', {}, `
  vec3 P = vWorld; float b = fract(P.z*2.2); col = mix(vec3(0.45,0.36,0.26), vec3(0.55,0.44,0.32), vnoise(vec3(P.y*2., P.z*30., 1.)));
  col *= 0.75 + 0.25*sst(0.0,0.04,b)*sst(1.0,0.96,b); bh = sst(0.0,0.04,b)*sst(1.0,0.96,b) + vnoise(vec3(P.y*40.,P.z*2.,0.))*0.3; bs = 0.02;`));
eaveBoards.rotation.y = -Math.PI / 2; eaveBoards.position.set(12.29, 1.75, 0); scene.add(eaveBoards);

// the porch lamp: wall plate, arm, cage, glass and glowing bulb
const lamp = new THREE.Group(); scene.add(lamp);
{
  const iron = new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.45, metalness: 0.8 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 40), iron); plate.position.set(LAMP.x + 0.2, 0.04, LAMP.z); lamp.add(plate);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 16), iron); arm.position.set(LAMP.x + 0.2, 0.55, LAMP.z); lamp.add(arm);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.32, 6), iron); cap.position.set(LAMP.x + 0.62, LAMP.y, LAMP.z); cap.rotation.z = -Math.PI / 2; lamp.add(cap);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 8), iron); bar.position.set(LAMP.x, LAMP.y + Math.cos(a) * 0.43, LAMP.z + Math.sin(a) * 0.43); bar.rotation.z = Math.PI / 2; lamp.add(bar); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.1, 6), iron); base.position.set(LAMP.x - 0.47, LAMP.y, LAMP.z); base.rotation.z = Math.PI / 2; lamp.add(base);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.86, 6, 1, true), new THREE.MeshPhysicalMaterial({ color: '#fff1d8', roughness: 0.35, transmission: 0, transparent: true, opacity: 0.35, emissive: '#ffb060', emissiveIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.copy(LAMP); glass.rotation.z = Math.PI / 2; lamp.add(glass);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd7a0').multiplyScalar(9) })); bulb.position.copy(LAMP); lamp.add(bulb);
  lamp.traverse(o => { if (o.isMesh && o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.radiusTop === 0.022) o.castShadow = true; });
  lamp.userData = { bulb, glass };
}
// glow halo sprite on the bulb
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,220,170,1)'); gr.addColorStop(0.2, 'rgba(255,180,100,0.45)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
halo.position.copy(LAMP); halo.scale.setScalar(2.6); scene.add(halo);

// moths circling the lamp
const mothTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const wing = (s) => { g.save(); g.translate(128, 64); g.scale(s, 1); const gr = g.createLinearGradient(0, 0, 120, 0); gr.addColorStop(0, '#5b4936'); gr.addColorStop(1, '#a58c6a'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(50, -64, 120, -50, 118, -10); g.bezierCurveTo(116, 20, 60, 40, 0, 14); g.fill();
    g.strokeStyle = 'rgba(40,28,18,0.6)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(40 + i * 15, -30 + i * 14, 100 - i * 6, -30 + i * 18); g.stroke(); }
    g.fillStyle = 'rgba(30,20,12,0.7)'; g.beginPath(); g.arc(70, -12, 7, 0, 7); g.fill(); g.restore(); };
  wing(1); wing(-1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const moths = [];
for (let i = 0; i < 7; i++) {
  const m = new THREE.Group();
  const wm = new THREE.MeshStandardMaterial({ map: mothTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 });
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), wm); wl.geometry.translate(0.11, 0, 0);
  const wr = wl.clone(); wr.scale.x = -1;
  const uvL = wl.geometry.attributes.uv; for (let k = 0; k < uvL.count; k++) uvL.setX(k, 0.5 + uvL.getX(k) * 0.5);
  const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 4, 8), new THREE.MeshStandardMaterial({ color: '#3d2f22', roughness: 1 })); bodyM.rotation.z = Math.PI / 2;
  m.add(wl, wr, bodyM); m.userData = { wl, wr, ph: rnd() * 6.28, r: 0.7 + rnd() * 1.1, sp: 0.8 + rnd() * 0.9, h: 0.6 + rnd() * 1.4, tilt: rnd() * 6.28 };
  wl.castShadow = wr.castShadow = true;
  scene.add(m); moths.push(m);
}
// one moth that sits on the wall (the gecko's prey in the hero shot)
const prey = moths[0];
function updateMoths(t) {
  moths.forEach((m, i) => {
    const d = m.userData; if (d.fixed) return;
    const a = d.ph + t * d.sp * 2.2;
    m.position.set(LAMP.x + Math.cos(a) * d.r * 0.9, LAMP.y + 0.3 + Math.sin(a * 1.3) * 0.5 * d.h, LAMP.z + Math.sin(a) * d.r);
    m.lookAt(m.position.clone().add(V(-Math.sin(a), Math.cos(a * 1.3) * 0.3, Math.cos(a))));
    const fl = Math.sin(t * 38 + d.ph) * 0.9; d.wl.rotation.y = fl; d.wr.rotation.y = -fl;
  });
}
// dust motes in the lamp light
const motes = (() => { const n = 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = LAMP.x + (rnd() - 0.5) * 6; p[i * 3 + 1] = 0.3 + rnd() * 3; p[i * 3 + 2] = LAMP.z + (rnd() - 0.5) * 6; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd9a8', size: 0.025, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(m); return m; })();

// creeper leaves at the edges of the wall (foreground depth)
const leafMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide }), 'leaf', {}, `
  vec2 uv = vRest.xy; float vein = 1.0 - sst(0.0, 0.012, abs(uv.x));
  col = mix(vec3(0.09,0.2,0.07), vec3(0.18,0.33,0.1), vnoise(vRest.xyz*30.+vRest.w*7.)) ; col = mix(col, vec3(0.3,0.42,0.2), vein*0.6); bh = vein; bs = 0.004;`, { attr: true });
function leafGeo() {
  const g = new THREE.PlaneGeometry(0.34, 0.42, 6, 8); const P = g.attributes.position, rest = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) + 0.21; const w = Math.sin(Math.PI * clamp(y / 0.42)) * 0.17 * (1 - y / 0.6) + 0.002; P.setXYZ(i, x / 0.17 * w, y, -Math.abs(x) * 0.35 + y * y * 0.4); rest.set([x / 0.17 * w, y, 0, 0], i * 4); }
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.computeVertexNormals(); return g;
}
const leaves = new THREE.Group(); scene.add(leaves);
{
  const lg = leafGeo();
  const vine = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); const st = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.018, 6), new THREE.MeshStandardMaterial({ color: '#3a2b1c', roughness: 0.9 })); st.castShadow = true; leaves.add(st);
    for (let i = 0; i < 26; i++) { const u = rnd(), p = c.getPoint(u); const l = new THREE.Mesh(lg, leafMat); l.position.copy(p); l.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.8); l.scale.setScalar(0.8 + rnd() * 0.7); l.castShadow = true; leaves.add(l); } };
  vine([[-6, 0.05, -2.9], [-2, 0.12, -2.4], [1, 0.08, -3.1], [4, 0.1, -2.6], [7, 0.05, -3.4], [10, 0.1, -2.9]]);
  vine([[-5, 0.06, 3.1], [-1, 0.1, 2.6], [2.5, 0.08, 3.3], [6, 0.12, 2.8]]);
}
