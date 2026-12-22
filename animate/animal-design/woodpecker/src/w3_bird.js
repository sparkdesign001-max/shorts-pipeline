
// ---------- the woodpecker (pileated): local frame y = up the trunk, z = out from the bark (bark at z = 0), faces -z ----------
const BY = 3.0;
const BIRD = new THREE.Group(); BIRD.position.set(0, BY, R + 0.012); scene.add(BIRD);
const FOOT = V(0, -0.13, 0.03);                             // body rocks about the feet
const BODYP = new THREE.Group(); BODYP.position.copy(FOOT); BIRD.add(BODYP);
const BODY = new THREE.Group(); BODY.position.copy(FOOT).negate(); BODYP.add(BODY);
const NECK = V(0, 0.27, 0.215);
const HEADP = new THREE.Group(); HEADP.position.copy(NECK); BODY.add(HEADP);
const BU = { uGhost: U(0), uTime: U(0), uBuild: U(1), uBristle: U(1), uWet: U(0), uBoneA: U(1) };
const rx = (f, deg, py = 0, pz = 0) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return (x, y, z) => { const yy = y - py, zz = z - pz; return f(x, py + yy * c + zz * s, pz - yy * s + zz * c); }; };

// shared feather shading: overlapping down-pointing feathers in (u, v), fine barbs up close, black with a blue-green sheen
const FEATHER_GLSL = `
vec3 feather(vec2 g, float aa, out float h){
  float r = floor(g.y); g.x += mod(r, 2.0) * 0.5;
  vec2 f = fract(g); float id = hash13(vec3(floor(g.x), r, 3.0));
  vec2 d = (f - vec2(0.5, 0.05)) * vec2(1.0, 0.62);
  float e = length(d);
  float body = sst(1.0, 0.0, e);
  float edge = sst(0.62, 0.5, e) * sst(0.36, 0.5, e);
  float barb = 0.5;
  float shaft = 1.0 - sst(0.0, 0.03, abs(f.x - 0.5));
  h = body * 0.8 + barb * 0.15 + shaft * 0.1 * aa;
  return vec3(body, edge, barb + id * 0.3);
}`;
const BUILD_B = `
  float bp = (vBuildY + 0.55) / 1.0 + (vnoise(vRest.xyz*40.)-0.5)*0.04;
  if (bp > uBuild) discard;
  emit += vec3(0.5,0.85,1.0) * sst(0.035, 0.0, uBuild - bp) * step(uBuild, 0.999) * 3.0;`;
function birdMat(kind, extra = {}) {
  const own = { uSide: U(1) };
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#4a5a6a'), ...extra });
  let frag = BUILD_B;
  if (kind === 'body' || kind === 'head') frag += `
    vec3 P = vRest.xyz;
    float aa = 1.0 - sst(0.0003, 0.0012, length(fwidth(P)));
    ${kind === 'body' ? `
    vec2 g = vec2(atan(P.x, P.z - 0.12) * 0.13, P.y) * vec2(60., 46.) + vec2(vnoise(P*40.), vnoise(P*40.+3.)) * 1.2;
    bool wing = abs(P.x) > 0.055 && P.z > 0.16 && P.y < 0.12;
    if (wing) g = vec2(P.z * 60. + abs(P.x) * 30., P.y * 14.0) + vec2(vnoise(P*30.)) * 0.6;` : `
    vec2 g = vec2(atan(P.x, P.z + 0.02) * 0.07, P.y + max(P.z, 0.0) * 0.4) * vec2(130., 100.) + vec2(vnoise(P*80.), vnoise(P*80.+3.)) * 1.2;`}
    float fh; vec3 F = feather(g, aa, fh);
    float fv = vnoise(P * 260.) * 0.5 + vnoise(P * 70.) * 0.5;
    vec3 black = vec3(0.022, 0.022, 0.026), white = vec3(0.86, 0.85, 0.8), red = vec3(0.78, 0.05, 0.04);
    float m = 0.0, rd = 0.0;
    ${kind === 'body' ? `
    // white stripe down the side of the neck to the shoulder
    float zc = 0.205 - (0.27 - P.y) * 0.2;
    float neckS = sst(0.012, 0.004, abs(P.z - zc)) * sst(0.028, 0.045, abs(P.x)) * sst(0.02, 0.09, P.y) * sst(0.3, 0.26, P.y);
    m = max(m, neckS);
    // white underwing flash hidden at rest; pale chin where the neck meets the head
    m = max(m, sst(0.22, 0.27, P.y) * sst(0.18, 0.16, P.z) * 0.85);` : `
    float sideK = sst(0.02, 0.05, abs(P.x));
    // red crest (and forehead), black eye stripe, white brow line, white face stripe to the neck, red moustache
    rd = sst(0.088, 0.1, P.y + P.z * 0.25);
    float brow = sst(0.006, 0.002, abs(P.y - 0.094 - P.z * 0.02)) * sst(-0.03, -0.01, P.z) * sideK;
    float face = sst(0.012, 0.004, abs(P.y - 0.04 + P.z * 0.18)) * sst(-0.085, -0.06, P.z) * sideK;
    float chin = sst(0.025, 0.005, P.y) * sst(0.0, -0.04, P.z);
    float must = sst(0.008, 0.003, abs(P.y - 0.022 + P.z * 0.05)) * sst(-0.08, -0.06, P.z) * sst(0.03, 0.0, P.z) * sideK;
    m = max(max(brow, face), chin * 0.9) * (1.0 - rd);
    rd = max(rd, must);`}
    float fe = (F.x - 0.5) * 0.25 + (fv - 0.5) * 0.4;
    m = sst(0.3, 0.7, m + fe); rd = sst(0.3, 0.7, rd + fe);
    vec3 c = mix(black, white, m);
    c = mix(c, red * (0.85 + 0.3 * fv), rd);
    // feather structure: lit body, darker overlaps, soft fluffy edge
    c *= 0.86 + 0.1 * F.x + 0.24 * fv;
    c = mix(c, c * 0.85, F.y * 0.2);
    c *= 0.94 + 0.08 * (F.z - 0.5);
    bh = F.x * 0.7 + F.z * 0.15 * aa + fv * 0.4; bs = ${kind === 'body' ? '0.0009' : '0.0005'};
    rough = mix(0.42, 0.65, max(m, rd));
    float rimF = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
    emit += mix(vec3(0.05,0.08,0.09), c * 0.4, max(m, rd)) * rimF * 0.5;
    col = c;
    if (uGhost > 0.0) {
      vec3 gc = vec3(0.35,0.75,1.0) * (0.12 + rimF*1.7);
      col = mix(col, vec3(0.0), uGhost*0.95); emit = mix(emit, gc, uGhost);
      alpha = mix(1.0, 0.08 + rimF*0.6, uGhost); bs *= 1.0 - uGhost;
    }`;
  if (kind === 'beak') frag += `
    vec3 P = vRest.xyz; float n = vnoise(P*vec3(60.,60.,900.));
    float tipK = sst(-0.17, -0.21, P.z);
    float ridge = 1.0 - sst(0.0, 0.006, abs(P.x)) ; ridge *= sst(0.04, 0.06, P.y);
    vec3 c = mix(vec3(0.035,0.035,0.04), vec3(0.085,0.082,0.08), n);
    c = mix(c, vec3(0.3,0.28,0.25), tipK*0.6);
    c = mix(c, c * 1.8, ridge * 0.5);
    c *= 0.85 + 0.3 * vnoise(P * vec3(300., 300., 30.));
    float seam = 1.0 - sst(0.0, 0.0018, abs(P.y - 0.042 - (P.z + 0.06) * 0.03));
    c *= 1.0 - seam * 0.8;
    // nostril slits at the base
    float nos = 1.0 - sst(0.0015, 0.003, abs(P.y - 0.058 - (P.z + 0.07) * 0.12)) ; nos *= sst(-0.064, -0.07, P.z) * sst(-0.1, -0.09, P.z) * sst(0.005, 0.012, abs(P.x));
    c = mix(c, vec3(0.0), nos);
    col = c; bh = n*0.5 + vnoise(P*vec3(200.,200.,40.))*0.5 + ridge * 0.6; bs = 0.0005; rough = mix(0.55, 0.4, tipK);
    float rimF = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
    if (uGhost > 0.0) { col = mix(col, vec3(0.), uGhost*0.9); emit += vec3(0.35,0.75,1.0)*(0.12+rimF*1.5)*uGhost; alpha = mix(1.0, 0.1 + rimF*0.6, uGhost); }`;
  if (kind === 'bone') frag += `
    float n = vnoise(vRest.xyz*300.);
    col = mix(vec3(0.76,0.71,0.62), vec3(0.95,0.92,0.85), n); bh = n; bs = 0.0003; rough = 0.5;
    float rimB = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.); alpha = mix(1.0, 0.1 + rimB * 0.8, 1.0 - uBoneA); emit += vec3(0.9,0.85,0.7) * rimB * (1.0 - uBoneA) * 0.4;`;
  if (kind === 'brain') frag += `
    vec3 P = vRest.xyz; float n = fbm(P*420.);
    col = mix(vec3(0.75,0.38,0.42), vec3(0.95,0.62,0.62), n); bh = n; bs = 0.0004; rough = 0.35;
    emit += vec3(1.0,0.1,0.05) * uSide * 1.5;`;
  if (kind === 'leg') frag += `
    vec3 P = vRest.xyz; vec4 w = worley(vec3(P.x*900., P.y*700., P.z*700.));
    float band = fract(P.x * 260.0); float sc = sst(0.0, 0.15, band) * sst(1.0, 0.8, band) * (0.7 + 0.3 * sst(0.0, 0.25, w.y-w.x));
    col = mix(vec3(0.13,0.13,0.14), vec3(0.3,0.29,0.28), sc*(0.6+0.4*w.z)); bh = sc; bs = 0.0003; rough = 0.55;`;
  if (kind === 'tongue') frag += `
    vec3 P = vRest.xyz; float n = vnoise(P*vec3(80.,600.,600.));
    col = mix(vec3(0.72,0.38,0.4), vec3(0.9,0.55,0.55), n); bh = n; bs = 0.0003;
    rough = mix(0.45, 0.06, uWet); emit += vec3(0.9,0.8,1.0) * uWet * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 4.) * 0.4;`;
  patchMat(m, 'wp-' + kind, { ...BU, ...own }, frag, { attr: true, vtx: 'vBuildY = (modelMatrix * vec4(position,1.0)).y - ' + BY.toFixed(2) + ';' });
  const ob = m.onBeforeCompile;
  m.onBeforeCompile = sh => { ob(sh);
    sh.vertexShader = sh.vertexShader.replace('varying vec4 vRest;', 'varying vec4 vRest; varying float vBuildY;');
    sh.fragmentShader = sh.fragmentShader.replace('varying vec4 vRest;', 'varying vec4 vRest; varying float vBuildY;').replace('void main() {', FEATHER_GLSL + '\nvoid main() {');
  };
  return m;
}
const bodyMat = birdMat('body'), headMat = birdMat('head'), beakMat = birdMat('beak', { sheen: 0, clearcoat: 0.15, clearcoatRoughness: 0.5 });
const boneMat = birdMat('bone', { sheen: 0, transparent: true }), brainMat = birdMat('brain', { sheen: 0, clearcoat: 0.8 }), legMat = birdMat('leg', { sheen: 0 });
const tongueMat = birdMat('tongue', { sheen: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
[bodyMat, headMat, beakMat].forEach(m => { m.transparent = true; });

// body: torso, wings folded on the back, neck, rump
const bodySDF = sdfOf([
  [rx(ellipsoid([0, 0.03, 0.165], [0.095, 0.185, 0.092]), -14, 0.03, 0.165), 0.05],
  [roundCone([0, -0.06, 0.15], [0, -0.21, 0.105], 0.075, 0.032), 0.07],
  [roundCone([0, 0.12, 0.19], [0, 0.29, 0.215], 0.062, 0.05), 0.06],
  [(x, y, z) => roundCone([0.062, 0.1, 0.215], [0.03, -0.25, 0.165], 0.05, 0.012)(0.062 + (x - 0.062) * 1.7, y, z), 0.04, true],
]);
const bodyF = (x, y, z) => smax(bodySDF(x, y, z), 0.035 - z, 0.03);
const bodyMesh = new THREE.Mesh(nets(field(bodyF, [-0.17, -0.3, 0.0], [0.17, 0.34, 0.33], 0.0042)), bodyMat);
bodyMesh.castShadow = bodyMesh.receiveShadow = true; BODY.add(bodyMesh);

// head (pivot at the neck): round skull, swept-back red crest, socket for the eye
const EYE = [0.054, 0.072, -0.03], ER = 0.0115;
const headSDF = (() => { const f = sdfOf([
    [ellipsoid([0, 0.055, -0.005], [0.066, 0.068, 0.08]), 0.04],
    [rx(ellipsoid([0, 0.1, 0.045], [0.03, 0.045, 0.085]), 28, 0.1, 0.045), 0.04],
    [rx(ellipsoid([0, 0.118, 0.11], [0.018, 0.026, 0.05]), 40, 0.118, 0.11), 0.03],
    [roundCone([0, 0.12, 0.08], [0, 0.135, 0.175], 0.022, 0.004), 0.03],
    [roundCone([0, -0.06, 0.0], [0, 0.03, -0.01], 0.056, 0.058), 0.04],
    [ellipsoid([0, 0.045, -0.06], [0.034, 0.03, 0.03]), 0.03],
  ]);
  return (x, y, z) => { let d = f(x, y, z); const ex = Math.abs(x) - EYE[0], ey = y - EYE[1], ez = z - EYE[2];
    d = smin(d, Math.hypot(ex * 1.2, ey, ez) - ER * 1.25, 0.012); d = smax(d, -(Math.hypot(ex - 0.004, ey, ez) - ER * 0.98), 0.004); return d; };
})();
const headMesh = new THREE.Mesh(nets(field(headSDF, [-0.085, -0.07, -0.1], [0.085, 0.17, 0.2], 0.0022)), headMat);
headMesh.castShadow = headMesh.receiveShadow = true; HEADP.add(headMesh);
// chisel beak: wedge-shaped, slightly flattened sideways
const beakSDF = (x, y, z) => roundCone([0, 0.046, -0.06], [0, 0.041, -0.215], 0.026, 0.002)(x * 1.45, y + Math.abs(x) * 0.6 - 0.004, z);
const beakMesh = new THREE.Mesh(nets(field(beakSDF, [-0.035, 0.01, -0.225], [0.035, 0.08, -0.04], 0.0015)), beakMat);
beakMesh.castShadow = true; HEADP.add(beakMesh);
const BEAKTIP = V(0, 0.04, -0.215);

// eyes with a nictitating membrane (third eyelid) that sweeps front to back
const eyeU = { uNict: U(0), uChip: U(0) };
function eyeMatFor(side) { return patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }), 'wpeye' + side, eyeU, `
  vec3 d = normalize(vRest.xyz); vec3 ax = normalize(vec3(${side}.0 * 0.92, 0.12, -0.3));
  float r = acos(clamp(dot(d, ax), -1., 1.)) / 0.95;
  vec3 t1 = normalize(cross(ax, vec3(0.,1.,0.))); float th = atan(dot(d, cross(ax, t1)), dot(d, t1));
  float fib = vnoise(vec3(th*10., r*5., 1.)) * 0.6 + vnoise(vec3(th*36., r*12., 3.)) * 0.4;
  vec3 iris = mix(vec3(0.16,0.09,0.04), vec3(0.36,0.22,0.1), fib);
  iris = mix(iris, vec3(0.3,0.22,0.1), sst(0.55, 0.95, r)*0.8);
  float pup = 1.0 - sst(0.46, 0.49, r);
  vec3 c = mix(iris, vec3(0.004), pup);
  c = mix(c, vec3(0.05,0.04,0.035), sst(0.92, 1.0, r));
  col = c; rough = 0.3;`); }
const membraneMat = patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, transparent: true, depthWrite: false, clearcoat: 1 }), 'nict', eyeU, `
  vec3 d = normalize(vRest.xyz);
  float front = (d.z + 1.0) * 0.5;                        // 0 at the beak side, 1 at the back
  float cover = 1.0 - sst(uNict - 0.04, uNict + 0.01, 1.0 - front);
  float edge = (1.0 - sst(0.0, 0.05, abs((1.0 - front) - uNict))) * step(0.02, uNict) * step(uNict, 0.98);
  col = mix(vec3(0.78,0.84,0.9), vec3(1.0), vnoise(vRest.xyz*900.)*0.3);
  alpha = cover * 0.78 + edge * 0.3; emit += vec3(0.6,0.75,0.9) * (edge * 0.6 + cover * 0.08);`);
const eyes = [1, -1].map(s => {
  const e = new THREE.Mesh(new THREE.SphereGeometry(ER, 40, 28), eyeMatFor(s)); e.position.set(EYE[0] * s, EYE[1], EYE[2]); HEADP.add(e);
  const mb = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.07, 40, 28), membraneMat); e.add(mb); mb.renderOrder = 3; return e;
});

// x-ray insides of the head: skull shell, tiny brain, hyoid horns + tongue
const skullSDF = (x, y, z) => { const a = Math.hypot(x / 0.056, (y - 0.058) / 0.058, (z - 0.0) / 0.068) - 1; const b = roundCone([0, 0.045, -0.06], [0, 0.041, -0.2], 0.02, 0.002)(x * 1.2, y, z); let d = smin(a * 0.056, b, 0.02); d = smax(d, -(Math.hypot(Math.abs(x) - EYE[0] + 0.005, y - EYE[1], z - EYE[2]) - ER * 1.05), 0.004); return smax(d, -(a * 0.056 + 0.0075), 0.002); };
const skull = new THREE.Mesh(nets(field(skullSDF, [-0.07, -0.01, -0.21], [0.07, 0.13, 0.08], 0.0014)), boneMat); HEADP.add(skull);
const brain = new THREE.Mesh(nets(field((x, y, z) => Math.hypot(x / 0.032, (y - 0.062) / 0.03, (z - 0.012) / 0.036) - 1 + 0.0 * Math.sin(x * 900) , [-0.05, 0.02, -0.04], [0.05, 0.11, 0.06], 0.0015)), brainMat); HEADP.add(brain);
brain.geometry.center(); brain.position.set(0, 0.062, 0.012);
// hyoid path: horn ends on top of the skull -> around the back -> under the jaw -> along the beak floor -> tongue tip (and out of the beak)
const HYO = new THREE.CatmullRomCurve3([V(0, 0.1, -0.052), V(0, 0.119, -0.01), V(0, 0.112, 0.04), V(0, 0.078, 0.07), V(0, 0.03, 0.068), V(0, 0.0, 0.035), V(0, 0.006, -0.02), V(0, 0.034, -0.07), V(0, 0.038, -0.14), V(0, 0.039, -0.2), V(0, 0.04, -0.3), V(0, 0.04, -0.42), V(0, 0.04, -0.56)], false, 'centripetal');
const HYOLEN = HYO.getLength();
const HYO_TIP0 = (() => { let best = 0; for (let i = 0; i <= 400; i++) { const p = HYO.getPointAt(i / 400); if (p.z > -0.2) best = i / 400; } return best; })();   // tongue tip sits just inside the beak at rest
const hyoMat = new THREE.MeshStandardMaterial({ color: '#ff9a7a', emissive: '#ff5a2a', emissiveIntensity: 0.8, roughness: 0.4, transparent: true, depthTest: false });
const horns = [1, -1].map(s => { const tb = new Tube(90, 10, hyoMat, HEADP); tb.mesh.renderOrder = 6; tb.mesh.castShadow = false; tb.side = s; return tb; });
const tongue = new Tube(60, 14, tongueMat, HEADP); tongue.mesh.castShadow = false;
// barbed tip + saliva beads
const tipG = new THREE.Group(); HEADP.add(tipG);
const barbs = [];
{ const bg = new THREE.ConeGeometry(0.0006, 0.0032, 6); bg.translate(0, 0.0016, 0);
  const bm = new THREE.MeshPhysicalMaterial({ color: '#f0d8c8', roughness: 0.2, clearcoat: 1 });
  for (let i = 0; i < 30; i++) { const b = new THREE.Mesh(bg, bm); const a = i * 2.4, along = (i % 10) * 0.0022; b.userData = { a, along }; tipG.add(b); barbs.push(b); } }
const beadMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transmission: 0.6, transparent: true, opacity: 0.55, clearcoat: 1, ior: 1.33 });
const beads = Array.from({ length: 10 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0016 + (i % 3) * 0.0006, 12, 8), beadMat); tipG.add(b); return b; });
function setTongue(ext, xray, barbK, wet) {
  // ext 0 = stowed (tip just inside the beak), 1 = full reach; the whole hyoid slides along its path
  const sh = ext * 0.62 / HYOLEN * HYOLEN;   // in curve fraction units below
  const tipU = Math.min(1, HYO_TIP0 + ext * (1 - HYO_TIP0)), baseU = Math.max(0, tipU - HYO_TIP0);
  const tongueU0 = Math.max(baseU, 0.5);
  const ptsH = [], ptsT = [];
  for (const tb of horns) {
    const pts = []; for (let i = 0; i < 90; i++) { const u = baseU + (tipU - baseU) * (i / 89) * 0.5; const p = HYO.getPointAt(u); p.x = tb.side * (0.006 + 0.02 * (1 - clamp(p.y / 0.11)) * clamp((p.z + 0.03) / 0.05)); pts.push(p); }
    tb.set(pts, V(1, 0, 0), () => 0.0028, () => 0.0028); tb.mesh.visible = xray > 0.02;
  }
  hyoMat.opacity = xray;
  const tp = []; const tu0 = baseU + (tipU - baseU) * 0.48; for (let i = 0; i < 60; i++) tp.push(HYO.getPointAt(lerp(tu0, tipU, i / 59)));
  tongue.set(tp, V(0, 1, 0), u => 0.004 * (1 - Math.pow(u, 6) * 0.75), u => 0.0034 * (1 - Math.pow(u, 6) * 0.75));
  const tip = HYO.getPointAt(tipU), tan = HYO.getTangentAt(tipU);
  tipG.position.copy(tip); tipG.quaternion.setFromUnitVectors(V(0, 0, -1), tan);
  barbs.forEach(b => { const { a, along } = b.userData; b.position.set(Math.cos(a) * 0.0028, Math.sin(a) * 0.0024, along - 0.0005); b.lookAt(tipG.localToWorld(V(Math.cos(a) * 0.02, Math.sin(a) * 0.02, along + 0.02))); b.rotateX(Math.PI / 2); b.scale.setScalar(barbK); b.visible = barbK > 0.01; });
  beads.forEach((b, i) => { b.position.set(Math.cos(i * 1.9) * 0.0033, Math.sin(i * 1.9) * 0.003, -0.003 + i * 0.0035); b.visible = wet > 0.05; b.scale.setScalar(wet); });
  tongueMat.userData.u.uWet.value = wet;
  tongue.mesh.visible = ext > 0.001 || xray > 0.02;
  return tipG;
}

// nostril bristles: tiny stiff feathers that grow forward over the nostril slits
const bristles = (() => { const g = new THREE.ConeGeometry(0.0006, 0.013, 4); g.translate(0, 0.0065, 0); const n = 360;
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#4e4438', roughness: 0.5, emissive: '#120e0a' }), n); const data = [];
  for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; const a = rnd() * 1.4 - 0.2; data.push({ s, x: s * (0.004 + Math.cos(a) * 0.022), y: 0.046 + Math.sin(a) * 0.022, z: -0.08 - rnd() * 0.012, k: rnd(), a }); }
  m.userData.data = data; HEADP.add(m); m.castShadow = true; m.frustumCulled = false; return m; })();
function setBristles(k) {
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  bristles.userData.data.forEach((d, i) => { const g = clamp(k * 1.4 - d.k * 0.4); e.set(-1.45 - d.k * 0.12, 0, -d.s * (0.15 + d.k * 0.25) * Math.cos(d.a) + 0.0); q.setFromEuler(e); M.compose(V(d.x, d.y, d.z), q, V(1, g * (0.8 + d.k * 0.5), 1)); bristles.setMatrixAt(i, M); });
  bristles.instanceMatrix.needsUpdate = true; bristles.visible = k > 0.01;
}

// legs + zygodactyl toes gripping the bark (toes are tubes that hug the trunk, claws dig in)
const legs = [1, -1].map(s => { const t = new Tube(10, 10, legMat, BODY); return t; });
const toes = [1, -1].map(s => [0, 1, 2, 3].map(() => new Tube(16, 8, legMat, BIRD)));
const clawMat = new THREE.MeshStandardMaterial({ color: '#1a1714', roughness: 0.35 });
const claws = [1, -1].map(() => [0, 1, 2, 3].map(() => { const c = new Tube(10, 8, clawMat, BIRD); return c; }));
const pads = [1, -1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.6 })); m.scale.set(1, 1, 0.6); m.castShadow = true; BIRD.add(m); return m; });
const FEET = [V(0.05, -0.135, 0.02), V(-0.05, -0.135, 0.02)];
const TOE_LEN = [0.07, 0.066, 0.056, 0.064];
function setFeet(zygo, curl = 0) {
  // toe angle from "up", positive toward the outside of that foot; zygo 0 = three toes forward + one back, 1 = two forward + two back
  const ANG = [-0.38, 0.12, Math.PI - 0.25, lerp(0.75, 2.6, zygo)];
  [0, 1].forEach(fi => {
    const s = fi === 0 ? 1 : -1, F = FEET[fi];
    const hipL = BIRD.worldToLocal(BODY.localToWorld(V(0.045 * s, -0.11, 0.08)));
    const ankle = F.clone().add(V(0, 0.01, 0.02));
    legs[fi].mesh.parent !== BIRD && BIRD.add(legs[fi].mesh); pads[fi].position.copy(F).add(V(0, 0, 0.004));
    legs[fi].set(curvePts([hipL, hipL.clone().lerp(ankle, 0.5).add(V(0.005 * s, -0.01, 0.01)), ankle, F.clone().add(V(0, 0, 0.004))], 10), V(s, 0, 0), u => lerp(0.0075, 0.0045, u), u => lerp(0.0085, 0.0045, u));
    [0, 1, 2, 3].forEach(ti => {
      const a = ANG[ti], d = V(Math.sin(a) * s, Math.cos(a), 0);
      const len = TOE_LEN[ti]; const pts = [];
      for (let i = 0; i < 16; i++) { const u = i / 15; const p = F.clone().addScaledVector(d, len * u); const wx = BIRD.position.x + p.x; p.z = Math.sqrt(R * R - wx * wx) - R + 0.008 + 0.008 * Math.sin(u * Math.PI) * (1 - curl) + 0.004 * (1 - u); pts.push(p); }
      toes[fi][ti].set(pts, V(0, 0, 1), u => lerp(0.0078, 0.0045, u), u => lerp(0.0068, 0.004, u));
      const cp = []; for (let i = 0; i < 10; i++) { const u = i / 9, an = u * 1.9; cp.push(pts[15].clone().addScaledVector(d, Math.sin(an) * 0.011).add(V(0, 0, (Math.cos(an) - 1) * 0.011 + 0.002))); }
      claws[fi][ti].set(cp, V(0, 0, 1), u => lerp(0.0032, 0.0004, u), u => lerp(0.0036, 0.0005, u));
    });
  });
}

// tail: eight stiff black feathers fanned down, tips pressed on the bark (the kickstand)
const tailU = { uStiff: U(0) };
const tailMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide }), 'tail', { ...tailU, uGhost: BU.uGhost, uBuild: BU.uBuild }, `
  vec2 uv = vRest.xy; float w = vRest.z;
  float shaft = 1.0 - sst(0.0, 0.0022, abs(uv.x));
  float barb = 0.5 + 0.5 * sin(abs(uv.x) * 900.0 - uv.y * 1400.0);
  float aa = 1.0 - sst(0.0006, 0.002, length(fwidth(vRest.xyz)));
  barb = mix(0.5, barb, aa);
  vec3 c = vec3(0.025,0.025,0.03) * (0.8 + 0.4 * barb);
  c = mix(c, vec3(0.08,0.075,0.07), shaft * 0.8);
  c *= 0.8 + 0.4 * vnoise(vec3(uv * vec2(20., 200.), w));
  col = c; bh = barb * 0.6 + shaft; bs = 0.0006; rough = 0.45;
  emit += vec3(1.0,0.7,0.25) * shaft * uStiff * (0.6 + 0.4 * sin(uv.y * 60.0 - uTime * 10.0));`, { attr: true });
tailMat.userData.u.uTime = BU.uTime;
const tailFeathers = [];
for (let i = 0; i < 8; i++) {
  const off = (i - 3.5) / 3.5;
  const g = new THREE.PlaneGeometry(1, 1, 6, 24); const P = g.attributes.position, rest = new Float32Array(P.count * 4);
  const len = 0.3 - Math.abs(off) * 0.06;
  for (let k = 0; k < P.count; k++) {
    const u = P.getX(k), v = P.getY(k) + 0.5;               // u -0.5..0.5 across, v 0 (base) .. 1 (tip)
    const wid = 0.056 * (1 - Math.pow(v, 3) * 0.6) * (v > 0.9 ? (1 - (v - 0.9) * 8) : 1);
    const x = u * wid, y = -v * len, z = -v * v * 0.07 - Math.abs(u) * wid * 0.25 + Math.sin(v * Math.PI) * 0.01;
    P.setXYZ(k, x, y, z); rest.set([x, y, i, 0], k * 4);
  }
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, tailMat); m.castShadow = true;
  m.position.set(off * 0.04, -0.17, 0.1 - Math.abs(off) * 0.012); m.rotation.set(0.12, off * 0.2, off * 0.22); m.userData.off = off;
  BODY.add(m); tailFeathers.push(m);
}

// skeleton for the build: spine, ribs, wing bones (shown only while the bird is assembled)
const skel = new THREE.Group(); BODY.add(skel);
{
  const spine = new THREE.CatmullRomCurve3([V(0, -0.26, 0.11), V(0, -0.14, 0.17), V(0, 0.0, 0.215), V(0, 0.14, 0.215), V(0, 0.22, 0.2), V(0, 0.3, 0.215)]);
  for (let i = 0; i < 26; i++) { const u = i / 25, p = spine.getPointAt(u); const v = new THREE.Mesh(new THREE.SphereGeometry(0.011 - u * 0.002, 12, 8), boneMat); v.position.copy(p); v.scale.set(1.3, 0.8, 1.1); skel.add(v); }
  for (let i = 0; i < 6; i++) { const y = 0.08 - i * 0.032; [1, -1].forEach(s => { const c = new THREE.CatmullRomCurve3([V(0.006 * s, y, 0.2), V(0.075 * s, y - 0.01, 0.17), V(0.085 * s, y - 0.03, 0.1), V(0.04 * s, y - 0.045, 0.05)]); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.0045, 6), boneMat); skel.add(m); }); }
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.2, 0.05), boneMat); keel.position.set(0, -0.02, 0.06); skel.add(keel);
  [1, -1].forEach(s => { const c = new THREE.CatmullRomCurve3([V(0.07 * s, 0.12, 0.2), V(0.1 * s, 0.02, 0.25), V(0.095 * s, -0.1, 0.22), V(0.085 * s, -0.24, 0.2)]); skel.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.006, 6), boneMat)); });
}
