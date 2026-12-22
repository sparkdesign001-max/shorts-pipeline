
// ---------- gecko materials ----------
// shared uniforms: build (dissolve from snout to tail), ghost (x-ray), pads (toe lamellae), dirt, newTail
const GU = { uGhost: U(0), uPads: U(1), uDirt: U(0), uTime: U(0), uGlow: U(0) };
const LU = { skin: U(1), muscle: U(1), bone: U(1) };
const BUILD_GLSL = `
  vec3 LP = vLocal;
  float bp = (1.62 - LP.x) / 3.6 + (vnoise(LP*30.)-0.5)*0.04;
  if (bp > uBuild) discard;
  float edgeGlow = sst(0.03, 0.0, uBuild-bp) * step(uBuild, 0.999);
  emit += vec3(0.55,0.85,1.0)*edgeGlow*3.0;`;
function geckoMat(kind, extra = {}) {
  const own = { uNewTail: U(0) };
  const uni = { ...GU, uBuild: LU[kind], ...own };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, ...extra });
  let frag = BUILD_GLSL;
  if (kind === 'skin') frag += `
    vec3 P = vRest.xyz; float dors = vRest.w;
    bool toe = P.x > 50.0;
    float ts = toe ? mod(P.x - 100.0, 4.0) : 0.0;
    if (toe) P = vec3(ts*0.16 + floor((P.x-100.0)/4.0)*1.7, P.y, P.z);
    // pattern: tokay blue-grey with orange and pale spots, pale belly
    vec3 wq = vec3(vnoise(P*9.), vnoise(P*9.+4.), vnoise(P*9.+8.))*0.45;
    vec4 sp = worley(P*vec3(8.,9.5,9.5) + wq);
    float spot = sst(0.4, 0.26, sp.x + (vnoise(P*45.)-0.5)*0.14 - (sp.w-0.5)*0.14);
    vec3 base = mix(vec3(0.24,0.34,0.52), vec3(0.36,0.46,0.62), vnoise(P*6.));
    vec3 orange = mix(vec3(0.88,0.3,0.1), vec3(0.98,0.48,0.18), sp.w);
    vec3 pale = vec3(0.72,0.78,0.84);
    vec3 c = base;
    float isO = step(0.38, sp.z), isP = step(sp.z, 0.22);
    c = mix(c, orange, spot*isO*(1.0-uNewTail));
    c = mix(c, pale, spot*isP*(1.0-uNewTail)*0.9);
    // tail bands
    float tailK = sst(-0.42, -0.6, P.x) * step(P.x, 50.0);
    float band = sst(0.3, 0.5, abs(fract(P.x*3.2)-0.5)*2.0);
    c = mix(c, mix(c*0.6, pale, 0.35*band), tailK*0.6*(1.0-uNewTail));
    vec3 belly = mix(vec3(0.74,0.72,0.66), vec3(0.85,0.8,0.7), vnoise(P*20.));
    belly = mix(belly, orange*0.9, step(0.8, hash13(floor(P*60.)))*0.5);
    c = mix(c, belly, sst(0.05, -0.45, dors));
    // regrown tail: plain, greyer, irregular
    c = mix(c, mix(vec3(0.36,0.39,0.42), vec3(0.48,0.5,0.52), vnoise(P*25.)), uNewTail*tailK);
    // granular scales + raised tubercles
    vec4 g1 = worley(P*(toe ? vec3(260.,330.,330.) : vec3(190.,210.,210.)));
    float gran = 1.0 - g1.x*g1.x*1.4;
    float seam = sst(0.0, 0.2, g1.y-g1.x);
    vec4 g2 = worley(P*vec3(28.,34.,34.) + 2.0);
    float tub = sst(0.42, 0.1, g2.x) * step(0.45, g2.z) * sst(-0.1, 0.5, dors) * (1.0-uNewTail*tailK) * (toe ? 0.0 : 1.0);
    float aa = 1.0 - sst(0.0015, 0.004, length(fwidth(P)));
    gran = mix(0.5, gran, aa); seam = mix(0.85, seam, aa);
    c *= 0.82 + 0.25*gran*seam;
    c = mix(c, c*1.25+0.04, tub*0.6);
    c *= mix(1.0, 0.72, 1.0 - seam);
    bh = gran*seam*0.6 + tub*1.4; bs = 0.0016;
    rough = mix(0.62, 0.42, gran*seam);
    // head details: mouth line, pale lips, nostrils
    if (!toe && P.x > 1.08) {
      float ym = 0.088 - (P.x-1.08)*0.09 + (P.x-1.08)*(P.x-1.08)*0.12;
      float side = 1.0 - sst(0.2, 0.75, abs(dors));
      float lip = (1.0 - sst(0.0, 0.016, abs(vLocal.y - ym))) * side * sst(1.1, 1.2, P.x);
      c = mix(c, vec3(0.78,0.74,0.62), lip*0.8);
      float mline = (1.0 - sst(0.0, 0.0035, abs(vLocal.y - ym))) * side * sst(1.1, 1.18, P.x);
      c = mix(c, vec3(0.04,0.03,0.03), mline);
      float nos = 1.0 - sst(0.006, 0.011, length(vec2(vLocal.x-1.535, abs(vLocal.z)-0.035)) + abs(vLocal.y-0.13)*0.5);
      c = mix(c, vec3(0.02), nos*step(0.1, vLocal.y));
    }
    // toe pads underneath: lamellae (scansors)
    if (toe) {
      float under = sst(0.0, -0.4, dors);
      float padZone = sst(0.25, 0.45, ts) * (1.0 - sst(0.93, 1.0, ts));
      float lam = fract(ts * 16.0);
      float ridge = sst(0.0, 0.18, lam) * (1.0 - sst(0.55, 1.0, lam));
      float chev = sst(0.0, 0.05, 0.5 - abs(P.z)*14.0);
      vec3 padC = mix(vec3(0.42,0.44,0.46), vec3(0.82,0.83,0.82), ridge) * (0.8 + 0.2*vnoise(vec3(ts*300., P.z*400., 0.)));
      float pk = under * padZone * uPads;
      c = mix(c, padC, pk);
      c = mix(c, vec3(0.86,0.76,0.7), under*padZone*(1.0-uPads)*0.85);   // smooth pink pad before the hairs exist
      bh = mix(bh, ridge*1.2, pk); rough = mix(rough, 0.75, pk);
      rough = mix(rough, 0.18, under*padZone*(1.0-uPads));
      emit += vec3(0.4,0.75,1.0) * pk * ridge * uGlow * 1.2;
      // dust on the toes
      float dd = step(1.0 - uDirt*0.35, hash13(floor(vec3(ts*90., P.y*400., P.z*400.))));
      c = mix(c, vec3(0.32,0.27,0.2), dd*0.9);
    }
    // soft subsurface-ish wrap and rim
    float rimF = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
    emit += c * rimF * 0.18;
    col = c;
    // x-ray ghost
    if (uGhost > 0.0) {
      vec3 gc = vec3(0.35,0.75,1.0) * (0.15 + rimF*1.6);
      col = mix(col, vec3(0.0), uGhost*0.9);
      emit = mix(emit, gc, uGhost);
      alpha = mix(1.0, 0.12 + rimF*0.7, uGhost);
      bs *= 1.0 - uGhost;
    }`;
  if (kind === 'muscle') frag += `
    vec3 P = vRest.xyz;
    float along = P.x; vec3 perp = vec3(0., P.y, P.z);
    vec4 w = worley(perp*55.0 + vec3(along*9., 0., 0.));
    float gap = w.y-w.x;
    float groove = sst(0.0, 0.2, gap);
    float fib = vnoise(perp*900. + vec3(along*40.,0.,0.));
    vec3 mus = mix(vec3(0.32,0.03,0.04), vec3(0.62,0.1,0.09), 0.3 + fib*0.4 + w.z*0.2);
    mus *= mix(0.4, 1.0, groove);
    float tline = (1.0 - sst(0.0, 0.05, gap)) * step(0.5, w.w);
    mus = mix(mus, vec3(0.92,0.88,0.84), tline*0.8);
    col = mus; bh = groove*0.7 + fib*0.3; bs = 0.0012; rough = 0.35;`;
  if (kind === 'bone') frag += `
    float n = vnoise(vRest.xyz*120.);
    col = mix(vec3(0.74,0.69,0.6), vec3(0.93,0.9,0.83), n); bh = n; bs = 0.0006; rough = 0.5;
    emit += vec3(1.0,0.45,0.2) * uGlow * step(abs(vLocal.x + 0.43), 0.012) * 3.0;`;
  patchMat(m, 'gk-' + kind, uni, frag, { attr: true, vtx: 'vLocal = position;' });
  // add vLocal varying
  const ob = m.onBeforeCompile;
  m.onBeforeCompile = sh => { ob(sh); sh.vertexShader = sh.vertexShader.replace('varying vec4 vRest;', 'varying vec4 vRest; varying vec3 vLocal;'); sh.fragmentShader = sh.fragmentShader.replace('varying vec4 vRest;', 'varying vec4 vRest; varying vec3 vLocal;'); };
  return m;
}
const skinMat = geckoMat('skin');
const tailMat = geckoMat('skin', { transparent: true });
const skinMatT = geckoMat('skin', { transparent: true });
const muscleMat = geckoMat('muscle', { side: THREE.DoubleSide });
const boneMat = geckoMat('bone');

// ---------- gecko body (x forward, y away from the wall, z to its left); 1 unit = 10 cm ----------
const SHL = [0.84, 0.09, 0.13], HIP = [0.06, 0.09, 0.14];
const bodySDF = (() => {
  const parts = [
    [ellipsoid([0.47, 0.1, 0], [0.6, 0.085, 0.2]), 0.1],
    [ellipsoid([0.42, 0.075, 0], [0.46, 0.06, 0.225]), 0.12],
    [ellipsoid([0.98, 0.1, 0], [0.18, 0.075, 0.125]), 0.1],                // neck
    [ellipsoid([1.25, 0.115, 0], [0.24, 0.088, 0.185]), 0.07],             // head
    [ellipsoid([1.17, 0.088, 0.11], [0.16, 0.072, 0.105], 0, -12), 0.05, true], // jowls
    [ellipsoid([1.43, 0.1, 0], [0.14, 0.065, 0.13]), 0.08],               // snout
    [ellipsoid([1.5, 0.095, 0], [0.06, 0.045, 0.075]), 0.06],
    [ellipsoid([1.33, 0.15, 0.11], [0.075, 0.058, 0.055]), 0.04, true],   // eye sockets bulge
    [ellipsoid([1.1, 0.115, 0.15], [0.04, 0.025, 0.02], 0, 30), 0.03, true], // ear region
    [ellipsoid([SHL[0], 0.085, 0.13], [0.11, 0.06, 0.08]), 0.06, true],
    [ellipsoid([HIP[0], 0.09, 0.13], [0.13, 0.065, 0.09]), 0.06, true],
    [roundCone([0.05, 0.09, 0], [-0.43, 0.085, 0], 0.11, 0.085), 0.1],
  ];
  const f = sdfOf(parts);
  return (x, y, z) => {
    let d = f(x, y, z);
    d = smax(d, 0.012 - y, 0.03);                        // flattened belly against the wall
    const ex = x - 1.33, ey = y - 0.158, ez = Math.abs(z) - 0.122;
    d = smin(d, Math.hypot(ex / 1.1, ey, ez) - 0.072, 0.02);              // lid ring bulge
    d = smax(d, -(Math.hypot(ex, ey, ez - 0.03) - 0.052), 0.008);          // socket opening
    const ear = Math.hypot((x - 1.1) / 0.02, (y - 0.12) / 0.016) - 1;   // ear opening dent
    d = smax(d, -(Math.max(ear * 0.016, Math.abs(Math.abs(z) - 0.165) - 0.01)), 0.006);
    return d;
  };
})();
const GK = new THREE.Group(); scene.add(GK);          // gecko root: sits on the wall, origin under the belly
const BODY = new THREE.Group(); GK.add(BODY);         // body sway/tilt
const fBody = field(bodySDF, [-0.5, -0.02, -0.3], [1.62, 0.24, 0.3], 0.0055);
const bodySkin = new THREE.Mesh(nets(fBody, 0), skinMat); bodySkin.castShadow = bodySkin.receiveShadow = true; BODY.add(bodySkin);
const bodyMus = new THREE.Mesh(nets(fBody, 0.008), muscleMat); bodyMus.castShadow = true; BODY.add(bodyMus);

// eyes: big, glossy, gold-green iris with a vertical notched pupil
const eyeU = { uPupil: U(0.12), uTime: U(0), uDust: U(0) };
const eyeMat = patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02 }), 'eye', eyeU, `
  vec3 d = normalize(vRest.xyz);
  float ang = acos(clamp(d.z, -1., 1.));
  vec2 q = d.xy;
  float r = ang / 1.05;
  float th = atan(q.y, q.x);
  float fib = vnoise(vec3(th*9., r*4., 1.)) * 0.6 + vnoise(vec3(th*30., r*10., 3.)) * 0.4;
  vec3 iris = mix(vec3(0.42,0.4,0.16), vec3(0.72,0.62,0.26), fib);
  iris = mix(iris, vec3(0.32,0.38,0.3), sst(0.45, 0.95, r)*0.6);
  iris *= 0.75 + 0.35*vnoise(vec3(th*60., r*3., 5.));
  float veins = 1.0 - sst(0.0, 0.05, abs(vnoise(vec3(th*6., r*6., 7.))-0.5));
  iris = mix(iris, vec3(0.35,0.22,0.12), veins*0.55);
  // pupil: vertical slit with four pinhole notches, opens into an oval in the dark
  float y = q.y / 0.66; float w = uPupil * (1.0 - y*y*0.9);
  float notch = 0.0; for (int i = 0; i < 4; i++) { float yy = -0.42 + float(i)*0.28; notch = max(notch, 1.0 - sst(0.0, 0.07, abs(y - yy))); }
  w += notch * 0.035 * (1.0 - sst(0.1, 0.3, uPupil));
  float pup = (1.0 - sst(w - 0.012, w + 0.012, abs(q.x))) * (1.0 - sst(0.95, 1.0, abs(y))) * step(0.0, d.z);
  vec3 c = mix(iris, vec3(0.005), pup);
  c = mix(c, vec3(0.12,0.12,0.1), sst(0.85, 1.05, r));
  col = c; rough = 0.4;
  // dust speck on the eye
  float dk = (1.0 - sst(0.04, 0.07, length(q - vec2(0.18, 0.28)))) * uDust;
  col = mix(col, vec3(0.45,0.38,0.3), dk); rough = mix(rough, 1.0, dk);`);
const eyes = [1, -1].map(s => {
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.058, 40, 28), eyeMat); e.position.set(1.33, 0.158, 0.122 * s);
  e.lookAt(V(1.33 + 0.3, 0.158 + 0.4, 0.122 * s + 0.9 * s)); BODY.add(e); return e;
});
// eye lid ring (scaly rim around the eye)


// ---------- limbs and toes ----------
// leg defs: shoulder/hip (local), side, front?
const LEGS = [
  { root: V(SHL[0], 0.08, SHL[2]), side: 1, front: true, toeYaw: 0.25 },
  { root: V(SHL[0], 0.08, -SHL[2]), side: -1, front: true, toeYaw: 0.25 },
  { root: V(HIP[0], 0.08, HIP[2]), side: 1, front: false, toeYaw: -0.55 },
  { root: V(HIP[0], 0.08, -HIP[2]), side: -1, front: false, toeYaw: -0.55 },
];
const UPPER = 0.2, LOWER = 0.18;
const legSkin = LEGS.map((l, i) => new Tube(26, 16, skinMat, BODY));
const legMus = LEGS.map((l, i) => new Tube(26, 12, muscleMat, BODY));
const legBone = LEGS.map((l, i) => new Tube(20, 8, boneMat, BODY));
const TOE_FAN = [-1.05, -0.5, 0.0, 0.48, 0.95];
const TOE_LEN = [0.11, 0.15, 0.17, 0.165, 0.145];
const toes = LEGS.map(() => TOE_FAN.map(() => new Tube(22, 12, skinMat, BODY)));
const toeBones = LEGS.map(() => TOE_FAN.map(() => new Tube(14, 6, boneMat, BODY)));
const palms = LEGS.map(() => { const g = new THREE.SphereGeometry(1, 20, 12); g.scale(0.055, 0.022, 0.05); restify(g, [0, 0, 0]); const m = new THREE.Mesh(g, skinMat); m.castShadow = true; BODY.add(m); return m; });
// two-bone IK, pole points outward and away from the wall
function ik(S, Wt, a, b, pole) {
  const d = new THREE.Vector3().subVectors(Wt, S); let L = d.length(); L = Math.min(L, a + b - 1e-3); d.normalize();
  const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return S.clone().addScaledVector(d, ca * a).addScaledVector(p, sa * a);
}
// foot state per leg: { pos: Vector3 (body local, on the wall plane y=0), yaw, curl (0..1 per toe or number), lift }
const feet = LEGS.map(l => ({ pos: new THREE.Vector3(), yaw: 0, curl: [0, 0, 0, 0, 0], lift: 0 }));
function restFoot(i) {
  const l = LEGS[i];
  return V(l.root.x + (l.front ? 0.16 : -0.16), 0, l.root.z + l.side * 0.31);
}
function buildLeg(i, layers) {
  const l = LEGS[i], f = feet[i];
  const S = l.root.clone();
  const fy = f.lift;
  const yawA = (l.front ? 0 : Math.PI) + f.yaw * l.side + (l.front ? 1 : -1) * 0 ;
  const fdir = V(Math.cos(l.front ? f.yaw * l.side : Math.PI - f.yaw * l.side), 0, Math.sin(l.front ? f.yaw * l.side : Math.PI - f.yaw * l.side));
  // foot heading: front feet point forward-out, hind feet point back-out
  const heading = l.front ? (0.55 * l.side) : (Math.PI - 0.75 * l.side);
  const hd = V(Math.cos(heading), 0, Math.sin(heading));
  const Wr = f.pos.clone(); Wr.y = 0.03 + fy;
  const pole = V(0, 1, 0).addScaledVector(V(0, 0, l.side), 1.4).addScaledVector(V(l.front ? -1 : 1, 0, 0), 0.4);
  const E = ik(S, Wr, UPPER, LOWER, pole);
  const Sin = S.clone().add(V(l.front ? -0.03 : 0.03, 0.01, -l.side * 0.06));
  const pts = curvePts([Sin, S, E, Wr], 26);
  const up = pts.map((p, k) => V(0, 1, 0));
  const R = u => u < 0.12 ? 0.07 : u < 0.5 ? lerp(0.068, 0.046, sst(0.12, 0.5, u)) : u < 0.6 ? 0.044 : lerp(0.046, 0.034, sst(0.6, 1.0, u)) + 0.012 * sst(0.62, 0.75, u) * (1 - sst(0.75, 0.95, u));
  legSkin[i].set(pts, up, R, u => R(u) * 0.85, 10 + i * 3);
  if (layers.mus) legMus[i].set(pts, up, u => R(u) * 0.86, u => R(u) * 0.72, 10 + i * 3);
  if (layers.bone) { const bp = curvePts([S, E, Wr], 20); legBone[i].set(bp, V(0, 1, 0), u => 0.012 + 0.008 * Math.abs(Math.sin(u * Math.PI * 2)), u => 0.012 + 0.008 * Math.abs(Math.sin(u * Math.PI * 2)), 0); }
  palms[i].position.copy(Wr).add(V(0, -0.008, 0)).addScaledVector(hd, 0.015); palms[i].rotation.set(0, -heading, 0);
  // toes fan out from the palm
  TOE_FAN.forEach((fa, k) => {
    const a = heading + fa * (l.front ? 1 : 1.05) * l.side;
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const len = TOE_LEN[k] * (l.front ? 1 : 1.1);
    const curl = Array.isArray(f.curl) ? f.curl[k] : f.curl;
    const start = Wr.clone().addScaledVector(dir, 0.028); start.y = 0.012 + fy * 0.7;
    const pts = [], n = 22; let p = start.clone(), th = 0;
    const side = V(-dir.z, 0, dir.x);
    for (let j = 0; j < n; j++) {
      const s = j / (n - 1);
      pts.push(p.clone());
      const pf = 1 - curl;                     // peel front
      const bend = s > pf ? (s - pf) / Math.max(curl, 1e-3) : 0;
      th = curl > 0 ? Math.min(bend * 3.4 * curl, 3.4) * clamp(curl * 1.6) : 0;
      const step = len / (n - 1);
      p = p.clone().addScaledVector(dir, Math.cos(th) * step).add(V(0, Math.sin(th) * step, 0));
    }
    const up = pts.map((q, j) => { if (j === 0) return V(0, 1, 0); const T = new THREE.Vector3().subVectors(pts[Math.min(j + 1, n - 1)], pts[j - 1]).normalize(); return new THREE.Vector3().crossVectors(side, T).normalize().negate().multiplyScalar(-1); });
    const wd = s => s < 0.3 ? lerp(0.012, 0.014, s / 0.3) : s < 0.86 ? lerp(0.014, 0.026, sst(0.3, 0.72, s)) : lerp(0.026, 0.008, sst(0.86, 1.0, s));
    const ht = s => s < 0.9 ? 0.011 : lerp(0.011, 0.004, (s - 0.9) / 0.1);
    toes[i][k].set(pts, up, wd, ht, 100 + 4 * k, 1 / len);
    if (layers.bone) toeBones[i][k].set(pts.map(q => q.clone().add(V(0, 0.002, 0))), up, s => 0.0035, s => 0.0035, 0);
  });
}

// ---------- tail (its own group so it can come off) ----------
const TAILG = new THREE.Group(); BODY.add(TAILG);
const TAIL_LEN = 1.45;
const tail = new Tube(70, 16, tailMat, TAILG);
const tailMus = new Tube(60, 10, muscleMat, TAILG);
const tailVerts = [];   // tail vertebrae
for (let i = 0; i < 34; i++) { const g = new THREE.CylinderGeometry(0.026 * (1 - i / 40), 0.026 * (1 - i / 40), 0.032, 10); g.rotateZ(Math.PI / 2); const sp = new THREE.BoxGeometry(0.01, 0.05 * (1 - i / 36), 0.006); sp.translate(-0.005, 0.03 * (1 - i / 40), 0); const tp = new THREE.BoxGeometry(0.008, 0.006, 0.09 * (1 - i / 34)); const m = new THREE.Mesh(restify(mergeGeometries([g, sp, tp].map(x => x.toNonIndexed()))), boneMat); m.castShadow = true; TAILG.add(m); tailVerts.push(m); }
const tailState = { wag: 0, ph: 0, len: 1, curve: 0.25, lift: 0 };
function tailPts(n, lenK = 1) {
  const pts = []; const L0 = TAIL_LEN * lenK;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const x = -0.38 - s * L0;
    const z = Math.sin(s * 2.2 + tailState.ph) * tailState.wag * s + Math.sin(s * 3.1) * tailState.curve * s * s;
    const y = 0.085 - s * 0.05 + tailState.lift * s * s;
    pts.push(V(x, y, z));
  }
  return pts;
}
const tailR = s => lerp(0.09, 0.012, Math.pow(s, 0.85)) * (s < 0.04 ? 0.95 : 1);
function buildTail(layers) {
  const lenK = tailState.len;
  if (lenK < 0.01) { tail.mesh.visible = false; tailMus.mesh.visible = false; tailVerts.forEach(v => v.visible = false); return; }
  tail.mesh.visible = true;
  const pts = tailPts(70, lenK);
  tail.set(pts, V(0, 1, 0), s => tailR(s) * (0.6 + 0.4 * lenK) * (s > 0.985 ? 0.3 : 1), s => tailR(s) * 0.8 * (0.6 + 0.4 * lenK) * (s > 0.985 ? 0.3 : 1), -0.38, -1);
  // rest coordinates for the tail run backwards along x
  tailMus.mesh.visible = !!layers.mus;
  if (layers.mus) tailMus.set(tailPts(60, lenK), V(0, 1, 0), s => tailR(s) * 0.86, s => tailR(s) * 0.7, -0.38, -1);
  const c = new THREE.CatmullRomCurve3(tailPts(40, lenK));
  tailVerts.forEach((v, i) => {
    const s = (i + 0.5) / tailVerts.length; v.visible = !!layers.bone && s < 0.97;
    if (!v.visible) return;
    const p = c.getPointAt(s), tg = c.getTangentAt(s);
    v.position.copy(p); v.quaternion.setFromUnitVectors(V(1, 0, 0), tg.negate()); v.scale.setScalar(lenK > 0.99 ? 1 : 0.6 + 0.4 * lenK);
  });
}

// ---------- skeleton of the body (skull, spine, ribs, girdles) ----------
const skel = new THREE.Group(); BODY.add(skel);
{
  const parts = [];
  const sk = new THREE.SphereGeometry(1, 28, 18); sk.scale(0.2, 0.06, 0.13); sk.translate(1.27, 0.115, 0); parts.push(sk);
  const sn = new THREE.SphereGeometry(1, 20, 12); sn.scale(0.13, 0.04, 0.08); sn.translate(1.45, 0.1, 0); parts.push(sn);
  [1, -1].forEach(s => { const j = new THREE.TorusGeometry(0.2, 0.011, 8, 30, 1.6); j.rotateX(Math.PI / 2); j.rotateY(-0.1 * s); j.translate(1.36, 0.075, -0.01 * s); j.scale(1, 1, 0.55); parts.push(j); });
  for (let i = 0; i < 26; i++) { const x = 1.02 - i * 0.055; const g = new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8); g.rotateZ(Math.PI / 2); g.translate(x, 0.12, 0); parts.push(g);
    const sp = new THREE.BoxGeometry(0.012, 0.03, 0.008); sp.translate(x - 0.006, 0.145, 0); parts.push(sp);
    if (x < 0.95 && x > 0.08) [1, -1].forEach(s => { const r = new THREE.TorusGeometry(0.15, 0.006, 6, 20, 2.1); r.rotateY(Math.PI / 2); r.rotateX(-0.25 * s); r.scale(1, 0.55, 1.35); r.translate(x - 0.02, 0.06, 0.004 * s); parts.push(r); }); }
  [[SHL, 0.07], [HIP, 0.08]].forEach(([p, r]) => [1, -1].forEach(s => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(0.08, 0.025, r); g.translate(p[0], 0.08, s * p[2] * 0.6); parts.push(g); }));
  const m = new THREE.Mesh(restify(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g))), boneMat); m.castShadow = true; skel.add(m);
  const sock = new THREE.MeshStandardMaterial({ color: '#100a08', roughness: 1 });
  [1, -1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sock); e.position.set(1.33, 0.15, 0.095 * s); skel.add(e); });
}

// ---------- tongue ----------
const tongueMat = patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 }), 'tongue', {}, `
  float n = vnoise(vRest.xyz*vec3(300.,600.,600.)); col = mix(vec3(0.78,0.28,0.3), vec3(0.92,0.45,0.45), n); bh = n; bs = 0.0008;
  col *= 0.75 + 0.25*sst(-0.6, 0.6, vRest.w);`, { attr: true });
const tongue = new Tube(30, 14, tongueMat, BODY); tongue.mesh.visible = false;
function setTongue(k, side = 1) {
  // k 0..1: out of the mouth, up over the eye, wipe across it, back in
  tongue.mesh.visible = k > 0.001 && k < 0.999;
  if (!tongue.mesh.visible) return;
  const ext = Math.sin(Math.PI * clamp(k * 1.1));
  const sweep = sst(0.25, 0.8, k);
  const eye = eyes[side > 0 ? 0 : 1].position;
  const mouth = V(1.5, 0.085, 0.05 * side);
  const tipTarget = V(lerp(1.42, 1.26, sweep), eye.y + 0.07, eye.z + side * 0.04);
  const tip = mouth.clone().lerp(tipTarget, ext);
  const mid = mouth.clone().lerp(tip, 0.5).add(V(0.07 * ext, -0.0, side * 0.08 * ext));
  const pts = curvePts([mouth.clone().add(V(-0.04, 0, 0)), mouth, mid, tip], 30);
  tongue.set(pts, V(0, 0, side).applyAxisAngle(V(1, 0, 0), -0.6 * side), s => (0.012 + 0.012 * Math.sin(Math.min(s, 0.97) * Math.PI * 0.55 + 0.3)) * (s > 0.96 ? 0.6 : 1), s => 0.006, 0);
}

// ---------- pose / gait ----------
const layersOn = { mus: false, bone: false };
// walk: body moves along its heading; diagonal pairs swing together
function gait(phase, stride = 0.22, lift = 0.05) {
  const offs = [0, 0.5, 0.5, 0];
  LEGS.forEach((l, i) => {
    const r = restFoot(i);
    const p = ((phase + offs[i]) % 1 + 1) % 1;
    const stance = 0.62;
    let dx, ly, curl;
    if (p < stance) { const k = p / stance; dx = stride * (0.5 - k); ly = 0; curl = 0; }
    else { const k = (p - stance) / (1 - stance); dx = stride * (-0.5 + inOut(k)); ly = Math.sin(Math.PI * k) * lift; curl = k < 0.5 ? Math.sin(Math.PI * k * 2) : 0; }
    feet[i].pos.set(r.x + dx, 0, r.z); feet[i].lift = ly;
    // toes peel from the tip in the first part of the swing
    feet[i].curl = TOE_FAN.map((_, k) => clamp(curl * 1.1 - k * 0.04));
  });
}
function stand() { LEGS.forEach((l, i) => { feet[i].pos.copy(restFoot(i)); feet[i].lift = 0; feet[i].curl = [0, 0, 0, 0, 0]; }); }
function poseGecko(layers = layersOn) {
  LEGS.forEach((l, i) => buildLeg(i, layers));
  buildTail(layers);
  legMus.forEach(t => t.mesh.visible = !!layers.mus); legBone.forEach(t => t.mesh.visible = !!layers.bone);
  toeBones.flat().forEach(t => t.mesh.visible = !!layers.bone);
  bodyMus.visible = !!layers.mus; skel.visible = !!layers.bone;
}
