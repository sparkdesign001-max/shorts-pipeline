
// ---------- pecking: rate (pecks per second) per stretch of the timeline; head contact at whole phases ----------
const PECK = [
  [L(1, 2.0), L(2, 0), 19],
  [L(3, 1.6), L(4, 0), 2.6],
  [L(4, 0.2), L(5, 0), 1.1],
  [L(5, 0.6), L(6, 0), 0.9],
  [L(6, 0), L(7, 1.0), 1.6],
  [L(13, 0), TL.end + 1, 7],
];
const strikes = [];
{ let ph = 0, last = 0; for (let t = 0; t < TL.end + 1; t += 0.001) { const r = PECK.find(p => t >= p[0] && t < p[1]); if (!r) { ph = Math.ceil(ph); continue; } ph += r[2] * 0.001; if (Math.floor(ph) > last) { last = Math.floor(ph); strikes.push(+t.toFixed(3)); } } }
function peckPhase(t) { const r = PECK.find(p => t >= p[0] && t < p[1]); if (!r) return null; const prev = strikes.filter(s => s <= t).pop() ?? r[0]; return { k: Math.min(1, (t - Math.max(prev, r[0])) * r[2]), rate: r[2] }; }
// head angle for a phase: 0 at contact, pulled back in between
const backAng = k => 0.5 - 0.5 * Math.cos(Math.PI * 2 * k);
function poseBird(t) {
  let a = 0.12;   // resting: head slightly back from the bark
  const pp = peckPhase(t);
  if (pp) a = backAng(pp.k) * (pp.rate > 10 ? 0.32 : 0.5);
  // the slow-motion impact (line 2): draw back, then one big hit at L(2, 1.0)
  if (t >= L(2) && t < L(3, 1.6)) { const k = t - L(2); a = k < 1.0 ? lerp(0.12, 0.55, outC(k / 0.7)) * (1 - inOut(ramp(k, 0.75, 1.0))) : 0; if (t >= L(3)) a = lerp(0, 0.12, ramp(t, L(3, 0.2), L(3, 1.0))); }
  if (t >= L(10) && t < L(10, 1.9)) a = 0.55;
  BODYP.rotation.x = a * 0.45;
  HEADP.rotation.x = a * 0.75;
  return a;
}
const lastStrike = t => strikes.filter(s => s <= t).pop() ?? -9;
let holeR = 0;
function updateChips(t) {
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let n = 0;
  const recent = strikes.filter(s => s <= t && t - s < 1.4).concat(t > L(2, 1.0) && t < L(3) ? [L(2, 1.0)] : []);
  const slow = (t > L(2) && t < L(3)) ? 0.22 : (t > L(4) && t < L(6)) ? 0.35 : 1;
  for (const s of recent) {
    const per = s === L(2, 1.0) ? 26 : 4;
    for (let j = 0; j < per && n < CHIPS; j++, n++) {
      const h1 = Math.sin(s * 91.3 + j * 12.9) * 43758.5, r1 = h1 - Math.floor(h1), h2 = Math.sin(s * 47.1 + j * 78.2) * 24634.6, r2 = h2 - Math.floor(h2), h3 = Math.sin(s * 13.7 + j * 3.1) * 9631.3, r3 = h3 - Math.floor(h3);
      const dt = (t - s) * slow;
      // chips fly out of the hole, mostly sideways and toward the bird's face
      const v = V((r1 - 0.5) * 1.6, 0.2 + r2 * 0.9, 0.5 + r3 * 0.9).multiplyScalar(0.9);
      const p = HOLE.clone().add(v.clone().multiplyScalar(dt)).add(V(0, -2.5 * dt * dt, 0));
      e.set(r1 * 6 + dt * 20 * r2, r2 * 6 + dt * 14, r3 * 6); q.setFromEuler(e);
      const sc = 0.5 + r3 * 0.9; M.compose(p, q, V(sc, sc, sc)); chips.setMatrixAt(n, M);
    }
  }
  for (; n < CHIPS; n++) { M.makeScale(0, 0, 0); chips.setMatrixAt(n, M); }
  chips.instanceMatrix.needsUpdate = true;
  holeR = Math.min(0.03, strikes.filter(s => s <= t).length * 0.00045);
  barkU.uHoleR.value = holeR;
}
// eye shot: a chip that flies at the eye (and bounces off the shut third eyelid)
const eyeChip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.003, 0.012), chipMat); scene.add(eyeChip);

// ---------- camera shots: [t0, t1, fromPos, fromLook, toPos, toLook, fov, opts] ----------
const W0 = WOOD;
// camera helper: frame a point from a direction (az: 0 = bird's right side, + toward its face / the bark, - toward its back; el: up),
// keeping the subject in the upper part of the frame (captions sit low)
const dirOf = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return V(Math.cos(e) * Math.cos(a), Math.sin(e), -Math.cos(e) * Math.sin(a)); };
const fh = (d, fov) => 2 * d * Math.tan(fov * Math.PI / 360);
function aim(tgt, d, az, el, fov, follow) {
  const T = () => follow === 'head' ? HEADP.localToWorld(V(...tgt)) : follow === 'tip' ? tipG.localToWorld(V(...tgt)) : follow === 'wood' ? WOOD.clone().add(V(...tgt)) : follow === 'headrest' ? hr(...tgt) : br(...tgt);
  return [() => T().addScaledVector(dirOf(az, el), d), () => T().add(V(0, -0.08 * fh(d, fov), 0))];
}
const S = (t0, t1, A, B, fov, o = {}) => [t0, t1, A[0], A[1], B[0], B[1], fov, o];
const HC = [0, 0.06, -0.05];          // head centre (head space)
const shots = [
  S(0, L(0, 2.1), aim([0, 0.06, 0.1], 1.6, -50, 12, 34), aim([0, 0.07, 0.1], 1.4, -44, 8, 34), 34, { ap: 0.0015 }),
  S(L(0, 2.1), L(1, 0), aim([0.3, -0.62, 0], 1.9, -70, 12, 36, 'wood'), aim([0.3, -0.66, 0], 1.45, -76, 6, 36, 'wood'), 36, { ap: 0.003, wood: true }),
  S(L(1, 0), L(1, 2.0), aim([0, 0.05, -0.1], 0.85, 28, 6, 34, 'head'), aim([0, 0.05, -0.11], 0.72, 22, 4, 34, 'head'), 34, { ap: 0.003 }),
  S(L(1, 2.0), L(2, 0), aim([0, 0.12, 0.06], 1.35, -38, 10, 34), aim([0, 0.13, 0.06], 1.25, -34, 8, 34), 34, { ap: 0.0025 }),
  S(L(2, 0), L(3, 0), aim([0, 0.05, -0.1], 0.75, 18, 4, 34, 'headrest'), aim([0, 0.05, -0.1], 0.66, 14, 4, 34, 'headrest'), 34, { ap: 0.003, shake: L(2, 1.0) }),
  S(L(3, 0), L(4, 0), aim(HC, 0.62, 0, 4, 34, 'head'), aim(HC, 0.55, 4, 4, 34, 'head'), 34, { ap: 0.002, xray: true }),
  S(L(4, 0), L(5, 0), aim([0.03, 0.06, -0.08], 0.55, 42, 10, 34, 'head'), aim([0.03, 0.06, -0.08], 0.5, 38, 8, 34, 'head'), 34, { ap: 0.005 }),
  S(L(5, 0), L(6, 0), aim([EYE[0], EYE[1], EYE[2]], 0.36, 22, 6, 32, 'head'), aim([EYE[0], EYE[1], EYE[2]], 0.3, 20, 5, 32, 'head'), 32, { ap: 0.009, mb: 0.007 }),
  S(L(6, 0), L(7, 0), aim([0.01, 0.05, -0.09], 0.42, 38, 12, 32, 'head'), aim([0.01, 0.05, -0.09], 0.38, 34, 12, 32, 'head'), 32, { ap: 0.008, mb: 0.007 }),
  S(L(7, 0), L(8, 0), aim([0.01, 0.05, -0.09], 0.38, 34, 12, 32, 'head'), aim([0.01, 0.05, -0.09], 0.36, 12, 18, 32, 'head'), 32, { ap: 0.008, mb: 0.007 }),
  S(L(8, 0), L(9, 0), aim([-0.55, 0.75, 0], 1.6, -90, 6, 36, 'wood'), aim([0.3, -0.62, 0], 1.45, -80, 6, 36, 'wood'), 36, { ap: 0.003, wood: true }),
  S(L(9, 0), L(10, 0), aim([0, 0.05, -0.12], 0.95, 0, 4, 34, 'head'), aim([0, 0.05, -0.17], 0.95, 4, 4, 34, 'head'), 34, { ap: 0.0015, xray: true }),
  S(L(10, 0), L(10, 1.9), aim([0, 0, 0.012], 0.2, 60, 18, 30, 'tip'), aim([0, 0, 0.01], 0.17, 55, 16, 30, 'tip'), 30, { ap: 0.01, mb: 0.008 }),
  S(L(10, 1.9), L(11, 0), aim([-0.15, 0.05, 0], 2.7, -90, 8, 36, 'wood'), aim([-0.15, 0.1, 0], 2.8, -86, 8, 36, 'wood'), 36, { ap: 0.002, wood: true }),
  [L(11, 0), L(12, 0), br(1.6, -0.2, 2.6), br(0, 0.1, 0.1), br(2.4, 1.6, 4.8), br(0, 0.5, 0.0), 38, { ap: 0.0015 }],
  S(L(12, 0), L(12, 2.6), aim([0.05, -0.14, 0.02], 0.26, 10, -50, 32), aim([0.05, -0.14, 0.02], 0.24, 14, -46, 32), 32, { ap: 0.004 }),
  S(L(12, 2.6), L(13, 0), aim([0, -0.2, 0.06], 1.1, 4, 4, 32), aim([0, -0.19, 0.06], 1.05, 8, 6, 32), 32, { ap: 0.0025, tripod: true }),
  S(L(13, 0), TL.end + 1, aim([0, 0.12, 0.06], 1.1, -40, 12, 32), aim([0, 0.06, 0.08], 1.8, -45, 10, 32), 32, { ap: 0.002 }),
];
const ev = v => typeof v === 'function' ? v() : v.clone();
function shotAt(t) { for (const sh of shots) if (t >= sh[0] && t < sh[1]) return sh; return shots[shots.length - 1]; }
function setCamera(t) {
  const s = shotAt(t), o = s[7] || {};
  const k = inOut((t - s[0]) / (s[1] - s[0]));
  camera.up.copy(o.up || V(0, 1, 0));
  camera.position.lerpVectors(ev(s[2]), ev(s[4]), k);
  const look = new THREE.Vector3().lerpVectors(ev(s[3]), ev(s[5]), k);
  if (o.shake && t > o.shake) { const a = Math.exp(-(t - o.shake) * 5) * 0.006; camera.position.add(V(Math.sin(t * 90) * a, Math.cos(t * 77) * a, 0)); }
  camera.fov = s[6]; camera.updateProjectionMatrix(); camera.lookAt(look);
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
  bokeh.uniforms.aperture.value = o.ap ?? 0.004; bokeh.uniforms.maxblur.value = o.mb ?? 0.005;
  return o;
}

// ---------- UI ----------
const ui = document.getElementById('ui').getContext('2d');
function proj(v) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z < 1]; }
function outlined(text, x, y, size, fill, stroke = 14, align = 'center') {
  ui.font = `${size}px Archivo`; ui.textAlign = align; ui.textBaseline = 'middle'; ui.lineJoin = 'round';
  ui.lineWidth = stroke; ui.strokeStyle = '#000'; ui.strokeText(text, x, y); ui.fillStyle = fill; ui.fillText(text, x, y);
}
const KEY = new Set(TL.keywords || []);
function captions(t) {
  const ws = TL.words || []; let cur = null;
  for (const w of ws) if (t >= w.start && t < w.end + 0.08) cur = w;
  if (!cur) return;
  const pop = back(ramp(t, cur.start, cur.start + 0.12));
  const y = H * 0.7, size = cur.big ? 150 : 92;
  ui.save(); ui.translate(W / 2, y); ui.scale(0.75 + pop * 0.25, 0.75 + pop * 0.25);
  const parts = cur.text.split(' '); ui.font = `${size}px Archivo`;
  const widths = parts.map(p => ui.measureText(p + ' ').width); const total = widths.reduce((a, b) => a + b, 0) - ui.measureText(' ').width;
  const fit = Math.min(1, (W - 90) / (total + size * 0.2)); ui.scale(fit, fit);
  let x = -total / 2;
  parts.forEach((p, i) => { const k = KEY.has(p.replace(/[^A-Z0-9-]/g, '')); outlined(p, x, 0, size, k || cur.big ? '#ffd21f' : '#ffffff', size * 0.2, 'left'); x += widths[i]; });
  ui.restore();
}
function numberPop(t, a, b, num, unit, pos) {
  const k = ramp(t, a, a + 0.25), out = ramp(t, b - 0.25, b); if (k <= 0 || out >= 1) return;
  let x, y; if (Array.isArray(pos)) [x, y] = pos; else { let vis; [x, y, vis] = proj(pos); if (!vis) return; }
  x = clamp(x, 200, W - 200); y = clamp(y, 260, H * 0.58);
  const s = back(k) * (1 - out);
  ui.save(); ui.translate(x, y); ui.scale(s, s); ui.globalAlpha = clamp(k * 3) * (1 - out);
  outlined(num, 0, 0, 120, '#ffffff', 20);
  ui.fillStyle = '#ffffff'; ui.fillRect(-90, 62, 180, 7); ui.strokeStyle = '#000'; ui.lineWidth = 3; ui.strokeRect(-90, 62, 180, 7);
  outlined(unit, 0, 100, 44, '#ffffff', 10);
  ui.restore();
}

// ---------- the frame ----------
function frame(t) {
  BU.uTime.value = t; grade.uniforms.uTime.value = t;
  const o = shotAt(t)[7] || {};
  // build: x-ray skeleton first, then feathers grow up from the tail
  const ghostBuild = 1 - ramp(t, 1.2, 2.0);
  BU.uBuild.value = t < 3 ? ramp(t, 0.15, 1.9) * 1.05 : 1.05;
  skel.visible = t < 2.2; skull.visible = t < 2.2 || !!o.xray || (t > L(2, 0.9) && t < L(3));
  brain.visible = skull.visible && t > L(2, 0.9);
  // beak grows into a chisel on "So you give it a beak"
  const bk = t < L(1) ? 0.45 : lerp(0.45, 1, outC(ramp(t, L(1, 0.2), L(1, 1.2))));
  beakMesh.scale.set(1, 1, 1); beakMesh.position.set(0, 0, 0);
  { const s = bk; beakMesh.scale.z = s; beakMesh.position.z = -0.06 * (1 - s); }
  // x-ray
  let ghost = 0; if (o.xray) ghost = win(t, shotAt(t)[0], shotAt(t)[1], 0.3) * 0.92;
  if (t > L(2, 0.9) && t < L(3)) ghost = 0.92 * ramp(t, L(2, 0.9), L(2, 1.1));
  BU.uGhost.value = Math.max(ghost, t < 2.2 ? 0.9 * ghostBuild : 0);
  BU.uBoneA.value = o.xray && t < L(4) ? 0.25 : 1;
  bodyMesh.visible = headMesh.visible = true;
  // brain: big (and hurting) on the impact, shrinks on "make its brain tiny"
  const shrink = inOut(ramp(t, L(3, 0.7), L(3, 2.0)));
  brain.scale.setScalar(t < L(3) ? 1.45 : lerp(1.45, 0.85, shrink));
  brainMat.userData.u.uSide.value = t > L(2, 1.0) && t < L(3, 0.4) ? 0.8 * (0.6 + 0.4 * Math.sin(t * 20)) : 0;
  // pose
  const ang = poseBird(t);
  const zygo = t < L(12, 0.5) ? (t < L(11) && t > 0 ? 1 : 0) : inOut(ramp(t, L(12, 0.5), L(12, 2.0)));
  setFeet(t < L(11) || t > L(12, 2.0) ? 1 : zygo, 0);
  tailMat.userData.u.uStiff.value = win(t, L(12, 2.8), L(13, 0), 0.4) * 0.35;
  // tongue
  let ext = 0, barbK = 0, wet = 0;
  if (t > L(9, 1.4) && t < L(10)) ext = 0.55 * inOut(ramp(t, L(9, 1.6), L(9, 3.6)));
  if (t >= L(10) && t < L(10, 1.9)) { ext = 0.24; barbK = outC(ramp(t, L(10, 0.2), L(10, 0.9))); wet = ramp(t, L(10, 0.8), L(10, 1.4)); }
  setTongue(ext, o.xray && t > L(9) ? ghost : 0, barbK, wet);
  horns.forEach(h => h.mesh.material.emissiveIntensity = 0.8 + 0.6 * Math.sin(t * 6));
  // bristles over the nostrils
  setBristles(t < L(7, 0.4) ? 0 : outC(ramp(t, L(7, 0.4), L(7, 2.2))));
  // third eyelid: shuts right before each hit in the eye shots
  let nict = 0;
  if (t > L(5, 0.6) && t < L(6)) { const nx = strikes.find(s => s > t - 0.25 && s < t + 0.35); if (nx !== undefined) { const d = t - nx; nict = d < 0 ? outC(ramp(d, -0.25, -0.1)) : 1 - ramp(d, 0.08, 0.3); } }
  eyeU.uNict.value = nict;
  // chip flying at the eye
  eyeChip.visible = (t > L(4, 0.2) && t < L(6));
  if (eyeChip.visible) {
    const s0 = strikes.filter(s => s <= t).pop() ?? L(4); const d = (t - s0) * 0.4;
    const from = HOLE.clone(), to = hr(EYE[0] + 0.006, EYE[1], EYE[2]);
    const p = from.clone().lerp(to, clamp(d / 0.12));
    if (d > 0.12) { const b = d - 0.12; p.add(V(0.25 * b, 0.12 * b - 2 * b * b, -0.05 * b)); }
    eyeChip.position.copy(p); eyeChip.rotation.set(t * 9, t * 6, 0);
  }
  // sawdust toward the nostrils, deflected once the bristles grow
  {
    const a = dustPts.geometry.attributes.position; const on = t > L(6) && t < L(8);
    dustPts.visible = on; const deflect = t > L(7, 1.2);
    const nos = hr(0.012, 0.058, -0.075);
    for (let i = 0; i < dustN; i++) {
      const [r1, r2, r3, r4] = dustSeeds[i]; const u = (r1 + t * (0.18 + r2 * 0.15)) % 1;
      const start = HOLE.clone().add(V((r2 - 0.5) * 0.04, (r3 - 0.5) * 0.03, 0.005));
      const p = start.clone().lerp(nos, u * 1.05);
      p.add(V((r3 - 0.5) * 0.012, (r4 - 0.5) * 0.012, (r2 - 0.5) * 0.012).multiplyScalar(Math.sin(u * 3.1)));
      if (deflect && u > 0.7) p.add(V(0.04 * (u - 0.7), 0.06 * (u - 0.7) * (r4 + 0.3), 0.03 * (u - 0.7)));
      a.setXYZ(i, p.x, p.y, p.z);
    }
    a.needsUpdate = true;
  }
  // cutaway set
  const inWood = !!o.wood; woodG.visible = inWood; woodKey.intensity = inWood ? 7 : 0; woodRim.intensity = inWood ? 0.6 : 0;
  let pull = 0, tk = 0;
  if (t > L(10, 1.9) && t < L(11)) { tk = ramp(t, L(10, 2.0), L(10, 3.2)); pull = ramp(t, L(10, 3.4), L(10, 4.6)); tk = pull > 0 ? 1 - pull * 0.95 : tk; }
  setWood(t, pull * 0.85, tk);
  // impact flash + rings
  const imp = t - L(2, 1.0);
  grade.uniforms.uRed.value = imp > 0 && t < L(3, 0.3) ? 0.9 * Math.exp(-imp * 1.6) : 0;
  setRings(imp > 0 && t < L(3) ? imp / 0.9 : (t > L(3, 1.6) && t < L(4) ? ((t - lastStrike(t)) / 0.3) : -1));
  rings.forEach(r => r.material.color.set(t > L(3) ? '#9dffb4' : '#bfe8ff').multiplyScalar(2.5));
  updateChips(t);
  // lights: sun follows the action for crisp shadows
  const tgt = inWood ? WOOD : BIRD.position;
  sun.target.position.copy(tgt); sun.position.copy(tgt).add(V(4.5, 8, 6));
  sun.intensity = inWood ? 0 : 3.2; hemi.intensity = inWood ? 0.25 : 0.75;
  scene.fog = inWood ? null : scene.fog || new THREE.FogExp2(FOGC, 0.055);
  if (!inWood && !scene.fog) scene.fog = new THREE.FogExp2(FOGC, 0.055);
  const xr = BU.uGhost.value;
  scene.background = inWood ? new THREE.Color('#1a120c') : FOGC.clone().lerp(new THREE.Color('#050b14'), xr);
  if (scene.fog) scene.fog.color.copy(FOGC).lerp(new THREE.Color('#050b14'), xr);
  barkU.uBarkS.value = 1 - xr * 0.9; leaves.visible = xr < 0.5; shafts.visible = xr < 0.5;
  sun.intensity *= 1 - xr * 0.6;
  // opening build: light the bird from the camera side so the first second reads
  if (t < L(0, 2.1)) { key.intensity = 9; key.distance = 6; key.angle = 0.45; key.position.copy(br(0.9, 0.9, 1.4)); key.target.position.copy(br(0, 0, 0.1)); grade.uniforms.uExpo.value = 1.25; }
  else { key.intensity = 0; grade.uniforms.uExpo.value = 1; }
  setCamera(t);
  composer.render();
  // --- UI ---
  ui.clearRect(0, 0, W, H);
  numberPop(t, L(1, 2.4), L(2, -0.1), '20', 'HITS A SECOND', [W / 2, H * 0.27]);
  numberPop(t, L(9, 2.4), L(10, -0.1), 'UP TO 3X', 'ITS BILL LENGTH', [W / 2, H * 0.26]);
  numberPop(t, L(11, 0.6), L(12, -0.1), '12,000', 'PECKS A DAY', [W / 2, H * 0.26]);
  if (o.tripod) {
    const k = ramp(t, L(12, 3.0), L(12, 3.6));
    if (k > 0) {
      const pts = [br(0.05, -0.135, 0.02), br(-0.05, -0.135, 0.02), br(0, -0.45, 0.0)].map(proj);
      ui.save(); ui.globalAlpha = k; ui.strokeStyle = '#ffd21f'; ui.lineWidth = 8; ui.setLineDash([22, 14]);
      ui.beginPath(); ui.moveTo(pts[0][0], pts[0][1]); ui.lineTo(pts[2][0], pts[2][1]); ui.lineTo(pts[1][0], pts[1][1]); ui.stroke();
      pts.forEach(p => { ui.fillStyle = '#ffd21f'; ui.beginPath(); ui.arc(p[0], p[1], 16 * k, 0, 7); ui.fill(); });
      ui.restore();
    }
  }
  captions(t);
  const fadeIn = 1 - ramp(t, 0, 0.25); if (fadeIn > 0) { ui.fillStyle = `rgba(0,0,0,${fadeIn})`; ui.fillRect(0, 0, W, H); }
  const fadeOut = ramp(t, TL.end - 0.7, TL.end); if (fadeOut > 0) { ui.fillStyle = `rgba(0,0,0,${fadeOut})`; ui.fillRect(0, 0, W, H); }
}
window.render = t => { frame(Math.max(0, Math.min(t, window.DURATION))); return true; };
document.fonts.load('92px Archivo').then(() => { window.render(0); window.ready = true; });
