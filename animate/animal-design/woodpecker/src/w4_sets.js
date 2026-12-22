
// ---------- rest pose of the head (cameras for macro shots use it, so they don't shake with every peck) ----------
BIRD.updateMatrixWorld(true);
const HEAD_REST = HEADP.matrixWorld.clone(), BIRD_REST = BIRD.matrixWorld.clone();
const hr = (x, y, z) => V(x, y, z).applyMatrix4(HEAD_REST);
const br = (x, y, z) => V(x, y, z).applyMatrix4(BIRD_REST);
const HOLE = hr(BEAKTIP.x, BEAKTIP.y, BEAKTIP.z);
barkU.uHoleC.value.copy(HOLE);

// ---------- wood chips (instanced slivers) and sawdust ----------
const CHIPS = 240;
const chipMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), 'chip', {}, `
  float k = hash13(floor(vRest.xyz * 9.0 + 3.0));
  col = mix(vec3(0.8,0.64,0.42), vec3(0.42,0.33,0.25), step(0.6, k)) * (0.8 + 0.4 * vnoise(vRest.xyz * 3000.));`);
const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.004, 0.018), chipMat, CHIPS); chips.castShadow = true; chips.frustumCulled = false; scene.add(chips);
const dustN = 500;
const dustPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustN * 3), 3)),
  new THREE.PointsMaterial({ color: '#e8d2a8', size: 0.0009, transparent: true, opacity: 0.85, depthWrite: false }));
dustPts.frustumCulled = false; scene.add(dustPts);
const dustSeeds = Array.from({ length: dustN }, () => [rnd(), rnd(), rnd(), rnd()]);

// ---------- shock rings for the impact shot ----------
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfe8ff').multiplyScalar(2.5), transparent: true, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const rings = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), ringMat.clone()); m.renderOrder = 8; HEADP.add(m); return m; });
function setRings(k, t0) {
  rings.forEach((m, i) => {
    const a = (k - i * 0.12);
    m.visible = a > 0 && a < 1;
    if (!m.visible) return;
    const z = lerp(BEAKTIP.z, 0.07, a), r = lerp(0.006, 0.05, Math.sqrt(a));
    m.position.set(0, lerp(BEAKTIP.y, 0.06, a), z); m.scale.set(r, r, r * 0.6 + 0.002);
    m.material.opacity = (1 - a) * 0.9;
  });
}

// ---------- cutaway of the tree: a grub in its tunnel (set far away, scaled x3) ----------
const WOOD = V(0, 0, 60);
const woodG = new THREE.Group(); woodG.position.copy(WOOD); scene.add(woodG);
const TUN = [[-1.05, 0.95], [-0.7, 0.86], [-0.42, 0.62], [-0.3, 0.3], [-0.05, 0.05], [0.25, -0.05], [0.42, -0.32], [0.38, -0.62], [0.2, -0.82]].map(([x, y]) => V(x, y, 0));
const tunCurve = new THREE.CatmullRomCurve3(TUN, false, 'centripetal');
const tunPts = tunCurve.getSpacedPoints(80);
const segDist = (x, y, z) => { let d = 1e9; for (let i = 0; i < tunPts.length - 1; i++) { const a = tunPts[i], b = tunPts[i + 1]; const bx = b.x - a.x, by = b.y - a.y; const h = clamp(((x - a.x) * bx + (y - a.y) * by) / (bx * bx + by * by)); const dx = x - a.x - bx * h, dy = y - a.y - by * h; d = Math.min(d, Math.hypot(dx, dy, z)); } return d; };
const woodSDF = (x, y, z) => {
  const bx = Math.max(Math.abs(x) - 1.0, Math.abs(y) - 1.6, Math.abs(z + 0.3) - 0.3);
  const rr = 0.075 + 0.01 * Math.sin(x * 20 + y * 13);
  return smax(bx, -(segDist(x, y, z) - rr), 0.02);
};
const woodMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), 'woodcut', {}, `
  vec3 P = vRest.xyz;
  float ring = sin((P.x + fbm(vec3(P.y * 1.5, P.x * 2., 0.)) * 0.12) * 70.0);
  float grain = vnoise(vec3(P.x * 220., P.y * 9., 0.)) * 0.6 + vnoise(vec3(P.x * 700., P.y * 30., 2.)) * 0.4;
  vec3 c = mix(vec3(0.58,0.4,0.22), vec3(0.42,0.27,0.13), sst(-0.2, 0.9, ring));
  c *= 0.82 + 0.3 * grain;
  float bark = sst(-0.86, -0.92, P.x);
  vec3 barkC = mix(vec3(0.18,0.13,0.09), vec3(0.38,0.3,0.22), vnoise(P * 40.)) * (0.8 + 0.3 * vnoise(P * 300.));
  c = mix(c, barkC, bark);
  c = mix(c, vec3(0.58,0.44,0.3), sst(-0.8, -0.86, P.x) * (1.0 - bark) * 0.7);   // cambium
  // tunnel walls: darker, packed with frass
  float inT = sst(-0.01, -0.03, P.z);
  c = mix(c, mix(vec3(0.16,0.1,0.05), vec3(0.36,0.25,0.14), vnoise(P * 260.)), inT);
  col = c; bh = grain * 0.5 + ring * 0.15 + inT * vnoise(P * 500.); bs = 0.004; rough = 0.8;`, { attr: true });
{
  const g = nets(field(woodSDF, [-1.1, -1.7, -0.65], [1.1, 1.7, 0.05], 0.012));
  const w = new THREE.Mesh(g, woodMat); w.receiveShadow = true; w.castShadow = true; woodG.add(w);
}
const grubMat = patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.6, transmission: 0 }), 'grub', {}, `
  vec3 P = vRest.xyz; float seg = 0.5 + 0.5 * cos(P.x * 120.0);
  col = mix(vec3(0.93,0.86,0.7), vec3(0.8,0.7,0.52), seg * 0.6) * (0.9 + 0.15 * vnoise(P * 400.));
  bh = 1.0 - seg; bs = 0.003;
  float rimF = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.);
  emit += vec3(0.5,0.4,0.25) * rimF * 0.25;`, { attr: true });
const grub = new Tube(40, 16, grubMat, woodG);
const grubHead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshStandardMaterial({ color: '#5a3418', roughness: 0.35 })); woodG.add(grubHead);
// the beak and tongue as they appear in the cutaway (x3 scale)
const woodBeak = new THREE.Mesh(beakMesh.geometry, beakMat); woodBeak.scale.setScalar(3); woodG.add(woodBeak);
const woodTongue = new Tube(90, 12, tongueMat, woodG);
const woodTip = new THREE.Group(); woodG.add(woodTip);
{ const bg = new THREE.ConeGeometry(0.0035, 0.016, 6); bg.translate(0, 0.008, 0); const bm = new THREE.MeshPhysicalMaterial({ color: '#f0d8c8', roughness: 0.2, clearcoat: 1 });
  for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(bg, bm); const a = i * 2.4; b.position.set(-(i % 5) * 0.011, Math.cos(a) * 0.011, Math.sin(a) * 0.011); b.rotation.set(a, 0, Math.PI / 2 + 0.6); woodTip.add(b); } }
function setWood(t, grubPull, tongueK) {
  // grub: curled at the end of the tunnel, wriggling; pulled back along the tunnel by the tongue
  const endU = 1 - grubPull;
  const pts = [];
  for (let i = 0; i < 40; i++) { const u = clamp(endU - 0.17 * (i / 39)); const p = tunCurve.getPointAt(u); const tn = tunCurve.getTangentAt(u); const w = Math.sin(t * 5 + i * 0.4) * 0.012 * (1 - grubPull * 0.5); p.x += -tn.y * w; p.y += tn.x * w; p.z = -0.005; pts.push(p); }
  pts.reverse();
  grub.set(pts, V(0, 0, 1), u => 0.048 * Math.sin(Math.PI * (0.12 + u * 0.8)), u => 0.045 * Math.sin(Math.PI * (0.12 + u * 0.8)));
  grubHead.position.copy(pts[pts.length - 1]).add(tunCurve.getTangentAt(clamp(endU)).multiplyScalar(0.02));
  // tongue: from the entrance along the tunnel to the grub
  const entr = tunCurve.getPointAt(0).clone().add(V(-0.25, 0.05, 0));
  woodBeak.position.copy(entr).add(V(-0.62 + 0.06 * tongueK, -0.12, 0.0)); woodBeak.rotation.set(0, -Math.PI / 2, 0);
  woodBeak.visible = tongueK > 0;
  const reach = tongueK * (endU - 0.02);
  woodTongue.mesh.visible = woodTip.visible = tongueK > 0.01;
  if (woodTongue.mesh.visible) {
    const tp = []; for (let i = 0; i < 90; i++) { const u = i / 89; const p = u < 0.15 ? entr.clone().lerp(tunCurve.getPointAt(0), u / 0.15) : tunCurve.getPointAt(reach * (u - 0.15) / 0.85); p.z = 0.0; tp.push(p); }
    woodTongue.set(tp, V(0, 0, 1), u => 0.012 * (1 - Math.pow(u, 6) * 0.6), u => 0.011 * (1 - Math.pow(u, 6) * 0.6));
    woodTip.position.copy(tp[89]); const tn = tunCurve.getTangentAt(Math.max(0.001, reach)); woodTip.rotation.set(0, 0, Math.atan2(tn.y, tn.x));
  }
}
const woodKey = new THREE.SpotLight('#ffe2bc', 0, 8, 0.7, 0.6, 1.0); woodKey.position.copy(WOOD).add(V(-2.2, 2.4, 1.2)); woodKey.target.position.copy(WOOD); woodKey.castShadow = true; woodKey.shadow.mapSize.set(1024, 1024); scene.add(woodKey, woodKey.target);
const woodRim = new THREE.PointLight('#ffb36a', 0, 3, 1.5); woodRim.position.copy(WOOD).add(V(0.3, -0.7, 0.35)); scene.add(woodRim);
