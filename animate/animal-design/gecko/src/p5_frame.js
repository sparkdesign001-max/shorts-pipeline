
// ---------- blood vessel through the tail base (x-ray shot) ----------
const vesselMat = new THREE.MeshStandardMaterial({ color: '#d0181c', emissive: '#ff2a1a', emissiveIntensity: 0.6, roughness: 0.3, transparent: true, depthTest: false });
const vesselB = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.5, 0.07, 0), V(0.0, 0.07, 0), V(-0.39, 0.07, 0)]), 30, 0.012, 8), vesselMat); vesselB.renderOrder = 5; BODY.add(vesselB);
const vesselT = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.38, 0.07, 0), V(-0.8, 0.06, 0), V(-1.3, 0.05, 0)]), 30, 0.01, 8), vesselMat.clone()); vesselT.renderOrder = 5; TAILG.add(vesselT);
const sphincter = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 24), new THREE.MeshStandardMaterial({ color: '#ffd0a0', emissive: '#ffb070', emissiveIntensity: 1.2, depthTest: false, transparent: true })); sphincter.rotation.y = Math.PI / 2; sphincter.position.set(-0.4, 0.07, 0); sphincter.renderOrder = 6; BODY.add(sphincter);
const fracture = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe6ff').multiplyScalar(3), transparent: true, depthTest: false })); fracture.rotation.y = Math.PI / 2; fracture.position.set(-0.4, 0.08, 0); fracture.renderOrder = 6; BODY.add(fracture);
// cells flowing in the vessel
const flowPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3)), new THREE.PointsMaterial({ color: '#ff6a5a', size: 0.03, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
flowPts.renderOrder = 7; BODY.add(flowPts);
// fixed moths: two on the eave (the "ceiling"), one on the wall near the hero spot
moths[1].userData.fixed = true; moths[1].position.set(12.27, 1.5, 0.4); moths[1].lookAt(11, 1.5, 0.4); moths[1].rotateZ(0.6);
moths[2].userData.fixed = true; moths[2].position.set(12.27, 2.2, 1.6); moths[2].lookAt(11, 2.2, 1.6);
const M15 = V(6.2, 0.02, 0.55);
moths[3].userData.fixed = true; moths[3].position.copy(M15); moths[3].lookAt(6.2, 1, 0.55); moths[3].rotateZ(Math.PI / 2);
// a moth in the dark area (the gecko's view at night)
const DARK = V(-4.5, 0, -1.2);
moths[4].userData.fixed = true; moths[4].scale.setScalar(1.8); moths[4].position.set(DARK.x + 2.1, 0.02, DARK.z + 0.1); moths[4].lookAt(DARK.x + 2.1, 1, DARK.z + 0.1); moths[4].rotateZ(Math.PI / 2 + 0.3);
const moonKey = new THREE.SpotLight('#c8d6ff', 0, 12, 0.5, 0.7, 1.2); moonKey.castShadow = true; moonKey.shadow.mapSize.set(2048, 2048); moonKey.shadow.bias = -0.0004; scene.add(moonKey, moonKey.target);

// ---------- where the gecko is ----------
const G0 = V(4.4, 0, 0.9), GW = V(1.55, 0, -2.9), G5 = V(4.6, 0, 1.7), G9 = V(3.4, 0, 1.2), G14 = V(5.0, 0, 0.75);
const gw = (x, y, z) => BODY.localToWorld(V(x, y, z));
const STRIDE = 0.2;
let tailFree = null;   // world matrix the tail froze at when it came off
function placeGecko(t) {
  GK.rotation.set(0, 0, 0); BODY.position.set(0, 0, 0); BODY.rotation.set(0, 0, 0);
  let pos = G0.clone(), dist = 0, mode = 'stand', speed = 0;
  tailState.wag = 0.03; tailState.ph = t * 0.8; tailState.curve = 0.3; tailState.len = 1; tailState.lift = 0;
  stand();
  if (t < L(2)) { /* build + look up */ BODY.rotation.y = Math.sin(t * 0.7) * 0.02; }
  else if (t < L(3)) {
    // run up the window glass, then slip and slide back down
    const k = t - L(2);
    const run = clamp(k / 1.9); dist = 1.25 * inOut(run) ;
    let slide = 0; if (k > 3.2) slide = 1.5 * inOut(ramp(k, 3.2, 4.5));
    pos = GW.clone().add(V(dist - slide, 0, 0));
    const ph = (dist + slide * 1.6) * 0.62 / STRIDE; gait(ph, STRIDE * (k > 3.2 ? 1.5 : 1), k > 3.2 ? 0.08 : 0.05);
    if (k > 1.9 && k < 3.2) { stand(); const w = Math.sin(k * 30) * 0.004 * ramp(k, 2.4, 3.2); pos.x -= ramp(k, 2.5, 3.2) ** 2 * 0.05 + w; }
    BODY.rotation.y = k > 3.2 ? Math.sin(k * 9) * 0.12 * win(k, 3.2, 4.7) : Math.sin(ph * Math.PI * 2) * 0.05;
    tailState.wag = 0.1; tailState.ph = ph * Math.PI * 2;
  }
  else if (t < L(5)) { pos = GW.clone().add(V(-0.25, 0, 0)); }
  else if (t < L(6)) {
    // hang from the front left foot, other feet off the wall
    const k = t - L(5);
    pos = G5.clone();
    BODY.position.y = 0.03; BODY.rotation.y = Math.sin(k * 2.2) * 0.06;
    [1, 2, 3].forEach(i => { feet[i].lift = 0.09 + 0.02 * Math.sin(k * 3 + i); feet[i].curl = [0.6, 0.7, 0.7, 0.7, 0.6]; feet[i].pos.x += (LEGS[i].front ? -0.04 : 0.06); feet[i].pos.z -= LEGS[i].side * 0.05; });
    feet[0].pos.y = 0; feet[0].lift = -0.03;
    tailState.wag = 0.12; tailState.ph = k * 2.5; tailState.lift = 0.08;
  }
  else if (t < L(8)) {
    // stuck, then peel the toes off one by one and lift the foot
    const k = t - L(6);
    pos = G5.clone();
    if (t < L(7)) { const tug = Math.max(0, Math.sin(k * 5.0)) * 0.035 * ramp(k, 0.6, 1.0); BODY.position.x = -tug; feet[0].pos.x += tug; feet[0].pos.z += tug * 0.3; }
    else {
      const p = t - L(7);
      feet[0].curl = TOE_FAN.map((_, i) => inOut(ramp(p, 0.4 + (4 - i) * 0.25, 1.9 + (4 - i) * 0.25)));
      const lift = ramp(p, 3.9, 4.25);
      feet[0].lift = outC(lift) * 0.12; feet[0].pos.x += outC(lift) * 0.08;
      if (p > 4.25) feet[0].curl = TOE_FAN.map(() => 1 - ramp(p, 4.6, 5.4));
    }
  }
  else if (t < L(10)) {
    // four clean steps
    const k = t - L(9, 1.9);
    pos = G9.clone();
    if (k > 0) { dist = 0.5 * clamp(k / 2.2); pos.x += dist; const ph = dist * 0.62 / STRIDE * 1.6; gait(ph, STRIDE * 0.62 / 0.62, 0.06); tailState.wag = 0.08; tailState.ph = ph * Math.PI * 2; }
  }
  else if (t < L(12)) { pos = DARK.clone(); BODY.rotation.y = 0.08; }
  else if (t < L(14)) {
    pos = DARK.clone().add(V(0, 0, 0)); BODY.rotation.y = 0.08;
    const k = t - L(13);
    if (t > L(12, 1.0)) { tailState.wag = 0.18; tailState.ph = t * 10; }
    if (k > 4.1) { const r = ramp(k, 4.1, 7.0); dist = 2.6 * r * r; pos.x += dist; const ph = dist * 0.62 / STRIDE; gait(ph, STRIDE * 1.4, 0.07); BODY.rotation.y = 0.08 + Math.sin(ph * Math.PI * 2) * 0.06; }
  }
  else { pos = G14.clone(); BODY.rotation.y = -0.15; }
  GK.position.copy(pos);
  return { pos };
}

// ---------- camera shots: [t0, t1, fromPos, fromLook, toPos, toLook, fov, opts] ----------
// positions may be functions (so the camera can follow the gecko); opts: up ('wall' = real up is +x, 'set' = +y), ap (bokeh aperture)
const UPW = V(1, 0, 0), UPS = V(0, 1, 0);
const gpos = (x, y, z) => () => GK.position.clone().add(V(x, y, z));
const shots = [
  [0, L(0, 1.5), V(G0.x + 0.75, 3.3, G0.z + 0.9), V(G0.x + 0.3, 0, G0.z), V(G0.x + 0.6, 3.0, G0.z + 1.3), V(G0.x + 0.25, 0, G0.z), 36, { ap: 0.003 }],
  [L(0, 1.5), L(1, 0), V(G0.x + 2.1, 1.25, G0.z + 1.6), V(G0.x + 0.8, 0.06, G0.z), V(G0.x + 1.7, 1.6, G0.z + 1.9), V(G0.x + 0.6, 0.06, G0.z), 34, { ap: 0.004 }],
  [L(1, 0), L(1, 1.6), V(G0.x - 2.4, 2.1, G0.z + 1.3), V(G0.x + 1.4, 0.1, G0.z), V(G0.x - 2.6, 2.3, G0.z + 1.4), V(LAMP.x - 1.2, 0.4, LAMP.z), 40, { ap: 0.002 }],
  [L(1, 1.6), L(2, 0), V(LAMP.x - 0.6, 2.9, 4.3), V(LAMP.x + 1.4, 1.0, 1.0), V(LAMP.x + 0.6, 2.6, 4.6), V(12.2, 1.8, 1.0), 42, { ap: 0.0015 }],
  [L(2, 0), L(2, 1.9), gpos(0.2, 2.7, 1.5), gpos(0.6, 0.05, 0), gpos(0.5, 2.8, 1.5), gpos(0.6, 0.05, 0), 38, { ap: 0.002 }],
  [L(2, 1.9), L(3, 0), gpos(0.5, -2.3, 0.6), gpos(0.5, 0.0, 0), gpos(0.4, -2.6, 0.7), gpos(0.3, 0.0, 0), 40, { ap: 0.0015, inside: true }],
  [L(3, 0), L(3, 2.5), gpos(0.9, -1.5, 0.6), gpos(1.0, 0.02, 0.4), gpos(1.15, -0.42, 0.55), gpos(1.12, 0.012, 0.5), 36, { ap: 0.004, inside: true }],
  [L(3, 2.5), L(4, 0), V(SET.x - 0.5, SET.y + 0.85, SET.z + 3.9), V(SET.x + 0.1, SET.y + 0.6, SET.z), V(SET.x - 0.3, SET.y + 0.7, SET.z + 3.3), V(SET.x + 0.15, SET.y + 0.45, SET.z), 40, { up: 'set', ap: 0.004, mb: 0.008, fog: 0.16 }],
  [L(4, 0), L(4, 2.6), V(SET.x - 0.1, SET.y + 0.6, SET.z + 1.7), V(SET.x + 0.15, SET.y + 0.3, SET.z), V(SET.x + 0.05, SET.y + 0.22, SET.z + 0.55), V(SET.x + 0.18, SET.y + 0.08, SET.z), 40, { up: 'set', ap: 0.01, mb: 0.008, fog: 0.2 }],
  [L(4, 2.6), L(5, 0), V(SET.x + 0.06, SET.y + 0.09, SET.z + 0.25), V(SET.x + 0.2, SET.y + 0.01, SET.z), V(SET.x + 0.11, SET.y + 0.055, SET.z + 0.18), V(SET.x + 0.21, SET.y + 0.006, SET.z), 42, { up: 'set', ap: 0.05, mb: 0.008, fog: 0.2 }],
  [L(5, 0), L(6, 0), V(G5.x + 0.5, 3.1, G5.z + 1.1), V(G5.x + 0.35, 0.05, G5.z), V(G5.x + 0.4, 2.8, G5.z + 1.3), V(G5.x + 0.4, 0.05, G5.z), 38, { ap: 0.002 }],
  [L(6, 0), L(7, 0), V(G5.x + 1.75, 0.6, G5.z + 1.05), V(G5.x + 1.05, 0.02, G5.z + 0.45), V(G5.x + 1.65, 0.55, G5.z + 1.0), V(G5.x + 1.05, 0.02, G5.z + 0.47), 36, { ap: 0.006 }],
  [L(7, 0), L(8, 0), V(G5.x + 1.5, 0.42, G5.z + 1.05), V(G5.x + 1.08, 0.04, G5.z + 0.5), V(G5.x + 1.55, 0.46, G5.z + 1.0), V(G5.x + 1.1, 0.06, G5.z + 0.5), 36, { ap: 0.008 }],
  [L(8, 0), L(9, 1.9), V(SET.x - 0.3, SET.y + 0.75, SET.z + 4.3), V(SET.x + 0.1, SET.y + 0.4, SET.z + 2.1), V(SET.x - 0.2, SET.y + 0.8, SET.z + 4.0), V(SET.x + 0.1, SET.y + 0.5, SET.z + 2.1), 40, { up: 'set', ap: 0.006, mb: 0.008, fog: 0.16 }],
  [L(9, 1.9), L(10, 0), gpos(0.7, 3.0, 1.0), gpos(0.45, 0.0, 0), gpos(0.9, 3.0, 1.0), gpos(0.45, 0.0, 0), 36, { ap: 0.002 }],
  [L(10, 0), L(10, 1.4), V(DARK.x - 0.6, 3.8, DARK.z + 2.4), V(DARK.x + 0.6, 0.0, DARK.z), V(DARK.x - 0.3, 3.4, DARK.z + 2.1), V(DARK.x + 0.7, 0.0, DARK.z), 40, { ap: 0.002, dark: true }],
  [L(10, 1.4), L(10, 4.0), () => gw(1.38, 0.28, 0.55), () => gw(1.33, 0.16, 0.12), () => gw(1.36, 0.23, 0.42), () => gw(1.33, 0.16, 0.12), 30, { ap: 0.012, dark: true }],
  [L(10, 4.0), L(11, 0), () => gw(0.65, 0.8, 0.15), () => gw(2.2, 0.0, 0.1), () => gw(0.8, 0.72, 0.15), () => gw(2.2, 0.0, 0.1), 42, { ap: 0.003, dark: true }],
  [L(11, 0), L(12, 0), () => gw(1.9, 0.45, 0.58), () => gw(1.38, 0.13, 0.11), () => gw(1.8, 0.4, 0.55), () => gw(1.38, 0.13, 0.11), 32, { ap: 0.008, dark: true }],
  [L(12, 0), L(13, 0), () => gw(-0.6, 3.0, 1.9), () => gw(-0.5, 0.1, 0), () => gw(-0.55, 2.8, 1.75), () => gw(-0.55, 0.1, 0), 40, { ap: 0.002, dark: true }],
  [L(13, 0), L(13, 4.1), () => gw(-0.05, 1.35, 1.1), () => gw(-0.5, 0.06, 0), () => gw(-0.2, 1.2, 0.95), () => gw(-0.5, 0.06, 0), 38, { ap: 0.004, dark: true }],
  [L(13, 4.1), L(14, 0), V(DARK.x - 1.3, 4.2, DARK.z + 2.3), V(DARK.x + 0.8, 0.3, DARK.z), V(DARK.x - 0.8, 4.4, DARK.z + 2.4), V(DARK.x + 1.5, 0.3, DARK.z), 40, { ap: 0.002, dark: true }],
  [L(14, 0), L(15, 0), V(G14.x - 0.6, 2.7, G14.z + 1.3), V(G14.x - 0.5, 0.05, G14.z), V(G14.x - 0.7, 2.5, G14.z + 1.1), V(G14.x - 0.6, 0.05, G14.z), 36, { ap: 0.003 }],
  [L(15, 0), TL.end + 1, V(G14.x + 2.0, 2.4, G14.z + 2.4), V(G14.x + 0.4, 0.1, G14.z), V(G14.x + 1.7, 2.1, G14.z + 2.1), V(G14.x + 0.5, 0.1, G14.z), 34, { ap: 0.004 }],
];
const ev = v => typeof v === 'function' ? v() : v.clone();
function setCamera(t) {
  let s = shots[shots.length - 1];
  for (const sh of shots) if (t >= sh[0] && t < sh[1]) { s = sh; break; }
  const o = s[7] || {};
  const k = inOut((t - s[0]) / (s[1] - s[0]));
  camera.up.copy(o.up === 'set' ? UPS : UPW);
  camera.position.lerpVectors(ev(s[2]), ev(s[4]), k);
  const look = new THREE.Vector3().lerpVectors(ev(s[3]), ev(s[5]), k);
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
  GU.uTime.value = t; grade.uniforms.uTime.value = t; eyeU.uTime.value = t;
  // --- build: bones, then muscle, then skin ---
  const bB = ramp(t, 0.0, 1.0), bM = ramp(t, 0.85, 1.9), bS = ramp(t, 1.75, 2.9);
  LU.bone.value = bB; LU.muscle.value = bM; LU.skin.value = bS;
  const showBone = t < 2.0 || (t > L(13, -0.2) && t < L(13, 4.3)), showMus = t > 0.85 && t < 3.0;
  if (t > 3) { LU.bone.value = 1; LU.muscle.value = 1; LU.skin.value = 1; }
  // --- gecko placement and pose ---
  placeGecko(t);
  eyes.forEach(e => e.visible = t > 0.9);
  // toe pads: smooth until "So you line every toe with pads"
  GU.uPads.value = t < L(3, 0.3) && t > L(2) ? 0 : t < L(3, 0.3) ? 1 : ramp(t, L(3, 0.3), L(3, 1.8));
  GU.uGlow.value = win(t, L(3, 0.3), L(3, 2.5), 0.4) * 0.8 + win(t, L(6, 0.5), L(6, 2.4), 0.3) * 0.7;
  GU.uDirt.value = t > L(9, 1.9) && t < L(10) ? 1 - ramp(t, L(9, 1.9), L(9, 4.0)) : 0;
  // tail: x-ray, snap, regrow
  const ghost = win(t, L(13, -0.1), L(13, 4.3), 0.35);
  GU.uGhost.value = ghost;
  tailMat.userData.u.uNewTail.value = t > L(14) ? 1 : 0;
  skinMat.transparent = false;
  const snapped = t > L(13, 1.6) && t < L(14);
  if (t >= L(14)) { tailState.len = 0.02 + 0.98 * inOut(ramp(t, L(14, 0.1), L(14, 1.9))); tailState.wag = 0.03; }
  const layers = { mus: showMus, bone: showBone };
  if (t > L(13, -0.2) && t < L(13, 4.3)) layers.bone = true;
  poseGecko(layers);
  // skin dissolves while the tail regrows (edge glow at the growing tip)
  // bones: only the tail vertebrae during the x-ray
  if (t > 3) { skel.visible = false; legBone.forEach(b => b.mesh.visible = false); toeBones.flat().forEach(b => b.mesh.visible = false); }
  boneMat.userData.u.uGlow.value = win(t, L(13, 0.2), L(13, 2.0), 0.3);
  // tail coming off: freeze its world transform to the talons
  GK.updateMatrixWorld(true);
  if (snapped) {
    const k = t - L(13, 1.6);
    if (TAILG.parent !== scene) { BODY.remove(TAILG); scene.add(TAILG); }
    TAILG.position.set(DARK.x - 0.03 - 0.06 * outC(clamp(k / 0.3)), 0, DARK.z); TAILG.rotation.set(0, 0.08, 0);
    if (k > 2.5) { const r = ramp(k, 2.5, 5.5); TAILG.position.add(V(0.3 * r, 1.2 * r * r, 0.4 * r)); TAILG.rotation.z = 0.5 * r; }
    tailState.wag = 0.25; tailState.ph = t * 14; buildTail(layers);
  } else if (TAILG.parent !== BODY) { scene.remove(TAILG); BODY.add(TAILG); TAILG.position.set(0, 0, 0); TAILG.rotation.set(0, 0, 0); }
  // x-ray extras
  const xr = ghost > 0.05;
  vesselB.visible = vesselT.visible = sphincter.visible = flowPts.visible = xr; fracture.visible = xr && t < L(13, 1.8);
  fracture.material.opacity = win(t, L(13, 0.2), L(13, 1.8), 0.3) * (0.6 + 0.4 * Math.sin(t * 18));
  vesselB.material.opacity = vesselT.material.opacity = ghost;
  const seal = ramp(t, L(13, 2.4), L(13, 3.4));
  sphincter.scale.setScalar(1.4 - 0.9 * seal); sphincter.material.opacity = ghost;
  { const a = flowPts.geometry.attributes.position; for (let i = 0; i < 40; i++) { let u = ((i / 40) + t * 0.35) % 1; let x = 0.5 - u * 1.8; if (seal > 0.5 && x < -0.36) x = -0.36 - (i % 5) * 0.004; if (snapped && x < -0.4 && seal < 0.5) x = -0.4 - (i % 7) * 0.02; a.setXYZ(i, x, 0.07, 0); } a.needsUpdate = true; }
  // --- talons ---
  TAL.visible = t > L(12, 0.3) && t < L(14);
  if (TAL.visible) {
    const k = t - L(12);
    const grip = ramp(k, 0.95, 1.25);
    poseTalons(grip);
    const tailW = TAILG.parent === BODY ? gw(-0.95, 0.1, 0) : TAILG.localToWorld(V(-0.95, 0.1, 0));
    const down = 1 - outC(ramp(k, 0.3, 1.0));
    TAL.position.copy(tailW).add(V(-0.05, 0.2 + down * 1.6, 0.03 + down * 0.8));
    TAL.rotation.set(0, 0.3, 0.15); TAL.scale.setScalar(1.5);
  }
  owlShadow.material.opacity = win(t, L(12, 0), L(12, 1.4), 0.3) * 0.75;
  owlShadow.position.set(DARK.x + lerp(2.5, -1.5, ramp(t, L(12), L(12, 1.4))), 0.02, DARK.z + lerp(1.5, 0, ramp(t, L(12), L(12, 1.4))));
  // --- eye: pupil opens in the dark, dust and lick ---
  eyeU.uPupil.value = t > L(10, 1.6) && t < L(12) ? lerp(0.1, 0.62, inOut(ramp(t, L(10, 1.8), L(10, 3.3)))) : 0.1;
  const lickK = ramp(t, L(11, 2.85), L(11, 4.2));
  setTongue(lickK, 1);
  eyeU.uDust.value = t > L(11, 1.6) && t < L(12) ? (lickK > 0.55 ? 0 : outC(ramp(t, L(11, 1.6), L(11, 2.0)))) : 0;
  // --- macro set ---
  const inSet = t > L(3, 2.5) && t < L(5) || (t > L(8) && t < L(9, 1.9));
  setG.visible = inSet;
  setKey.intensity = inSet ? 1.3 : 0; setRim.intensity = inSet ? 2.2 : 0;
  atoms.visible = t > L(4, 2.2) && t < L(5);
  const bondK = win(t, L(4, 3.0), L(5, 0.2), 0.4);
  bonds.material.opacity = bondK * (0.5 + 0.5 * Math.sin(t * 25));
  glowDots.material.opacity = bondK;
  setaMat.userData.u.uGlowS.value = bondK * 0.2 + win(t, L(3, 2.6), L(3, 4.6), 0.4) * 0.25;
  // dust falls in, then gets flung off
  {
    const d = dust.userData.d; const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    const fall = ramp(t, L(8, 0.0), L(8, 2.2));
    const fly = t - L(9, 0.2);
    d.forEach((g, i) => {
      let y = lerp(3.0 + i * 0.03, g.y, outC(clamp(fall * 1.3 - g.delay * 0.5)));
      let x = g.x, z = g.z, r = g.r + t * 0.3 * (fly > 0 ? 6 : 0.2);
      if (fly > g.delay * 0.6) { const f = fly - g.delay * 0.6; x += g.vx * f; y += g.vy * f + 0.5 * f * f; z += g.vz * f; }
      q.setFromEuler(new THREE.Euler(r, r * 0.7, r * 0.3)); m.compose(V(x, y, z), q, V(g.s, g.s, g.s)); dust.setMatrixAt(i, m);
    });
    dust.instanceMatrix.needsUpdate = true; dust.visible = t > L(8) && t < L(9, 1.9);
    setaMat.userData.u.uDirtS.value = t > L(8, 1.0) && t < L(9, 0.6) ? 1 : 0;
    const bendT = t - L(9, 0.1);
    updateSetae(bendT > 0 && bendT < 1.6 ? (x, z) => { const k = bendT - (x + 2.6) * 0.12; return k < 0 ? 0 : k < 0.18 ? -0.35 * (k / 0.18) : -0.35 * Math.cos((k - 0.18) * 22) * Math.exp(-(k - 0.18) * 6); } : null);
    heroSeta.rotation.z = 0;
  }
  // --- lighting per scene ---
  const o0 = shots.find(sh => t >= sh[0] && t < sh[1])?.[7] || {};
  const dark = !!o0.dark;
  lampL.intensity = dark ? 4 : 22; halo.visible = true;
  moon.intensity = dark ? 0.35 : 0.5; hemi.intensity = dark ? 0.12 : 0.2;
  moonKey.intensity = dark ? 9 : 0; moonKey.position.copy(GK.position).add(V(1.5, 3.2, 2.6)); moonKey.target.position.copy(GK.position).add(V(0.4, 0, 0));
  roomLight.intensity = o0.inside ? 6 : 0;
  key.intensity = 0;
  if (!dark && !o0.inside && !inSet) { key.intensity = 6; key.position.copy(GK.position).add(V(3.5, 2.5, 1.8)); key.target.position.copy(GK.position).add(V(0.5, 0, 0)); }
  if (t > L(2) && t < L(3) && !o0.inside) { key.intensity = 14; key.position.copy(GK.position).add(V(2.5, 2.5, 2.0)); key.target.position.copy(GK.position).add(V(0.6, 0, 0)); }
  scene.fog = o0.fog ? new THREE.FogExp2('#05080e', o0.fog) : null;
  updateMoths(t);
  setCamera(t);
  // night vision wipe: your eyes vs the gecko's
  const wipeOn = t > L(10, 4.0) && t < L(11);
  grade.uniforms.uWipe.value = wipeOn ? lerp(1.05, 0.5, inOut(ramp(t, L(10, 4.1), L(10, 4.9)))) : -1;
  grade.uniforms.uExpo.value = wipeOn ? 1.5 : 1.0;
  grade.uniforms.uVig.value = 0.55;
  composer.render();
  // --- UI ---
  ui.clearRect(0, 0, W, H);
  numberPop(t, L(3, 3.0), L(3, 4.8), '6.5 MILLION', 'HAIRS', [W / 2, H * 0.3]);
  numberPop(t, L(4, 1.0), L(4, 2.7), '1,000', 'TIPS PER HAIR', [W / 2, H * 0.3]);
  numberPop(t, L(5, 0.7), L(5, 2.4), '290 LB', 'ON ONE FOOT', gw(1.05, 0.25, 0.45));
  numberPop(t, L(7, 2.9), L(7, 4.8), '0.015', 'SECONDS', [W / 2, H * 0.3]);
  if (t > L(9, 1.9) && t < L(10)) { const k = t - L(9, 1.9); const n = Math.min(4, Math.floor(k / 0.55) + 1); numberPop(t, L(9, 1.9 + (n - 1) * 0.55), n < 4 ? L(9, 1.9 + n * 0.55) : L(10), String(n), n < 4 ? 'STEP' : 'STEPS', [W / 2, H * 0.28]); }
  numberPop(t, L(10, 4.6), L(10, 6.6), '350X', 'BETTER', [W * 0.72, H * 0.3]);
  if (wipeOn) { const a = ramp(t, L(10, 4.8), L(10, 5.1)); ui.globalAlpha = a; outlined('YOU', W * 0.25, H * 0.12, 70, '#ffffff', 12); outlined('GECKO', W * 0.75, H * 0.12, 70, '#ffd21f', 12); ui.globalAlpha = 1; }
  captions(t);
  const fadeIn = 1 - ramp(t, 0, 0.25); if (fadeIn > 0) { ui.fillStyle = `rgba(0,0,0,${fadeIn})`; ui.fillRect(0, 0, W, H); }
  const fadeOut = ramp(t, TL.end - 0.7, TL.end); if (fadeOut > 0) { ui.fillStyle = `rgba(0,0,0,${fadeOut})`; ui.fillRect(0, 0, W, H); }
}
window.render = t => { frame(Math.max(0, Math.min(t, window.DURATION))); return true; };
document.fonts.load('92px Archivo').then(() => { window.render(0); window.ready = true; });
</script>
</body>
</html>
