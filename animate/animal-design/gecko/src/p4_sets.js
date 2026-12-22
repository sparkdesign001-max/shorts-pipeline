
// ---------- window in the wall (for the belly-through-glass shot) ----------
const WIN = { x0: 1.2, x1: 3.8, z0: -4.2, z1: -1.6 };
{
  // cut the hole into the wall shader
  const ob = wallMat.onBeforeCompile;
  wallMat.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('vec3 P = vWorld;', `vec3 P = vWorld; if (P.x > ${WIN.x0.toFixed(2)} && P.x < ${WIN.x1.toFixed(2)} && P.z > ${WIN.z0.toFixed(2)} && P.z < ${WIN.z1.toFixed(2)}) discard;`); };
  wallMat.customProgramCacheKey = () => 'wall-win';
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), wallMat); inner.rotation.x = Math.PI / 2; inner.position.set(2.5, -0.06, -2.9); scene.add(inner);
  const wood = new THREE.MeshStandardMaterial({ color: '#3b2a1d', roughness: 0.7 });
  const fr = (x, z, sx, sz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.12, sz), wood); b.position.set(x, -0.02, z); b.castShadow = b.receiveShadow = true; scene.add(b); };
  const cx = (WIN.x0 + WIN.x1) / 2, cz = (WIN.z0 + WIN.z1) / 2, wx = WIN.x1 - WIN.x0, wz = WIN.z1 - WIN.z0;
  fr(WIN.x0, cz, 0.12, wz + 0.12); fr(WIN.x1, cz, 0.12, wz + 0.12); fr(cx, WIN.z0, wx + 0.12, 0.12); fr(cx, WIN.z1, wx + 0.12, 0.12);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(wx, wz), patchMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }), 'glass', {}, `
    float sm = fbm(vWorld*vec3(3.,1.,3.)); alpha = 0.06 + sst(0.55, 0.8, sm)*0.12; col = vec3(0.8,0.85,0.9);`));
  glass.rotation.x = -Math.PI / 2; glass.position.set(cx, 0.0, cz); scene.add(glass);
  // the room inside: dark walls, warm light from a lamp out of shot
  const rm = new THREE.MeshStandardMaterial({ color: '#3a3029', roughness: 0.95, side: THREE.BackSide }), hid = new THREE.MeshBasicMaterial({ visible: false });
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 14), [rm, rm, hid, rm, rm, rm]);
  room.position.set(2.5, -3.6, -2.9); scene.add(room);
}
const roomLight = new THREE.PointLight('#ffd2a0', 0, 0, 1.4); roomLight.position.set(2.0, -2.2, -1.2); scene.add(roomLight);

// ---------- night garden backdrop (real "up" is +x, outward from the wall is +y) ----------
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vD; ${GLSL_NOISE}
    void main(){ vec3 d = normalize(vD); float up = d.x;
      vec3 c = mix(vec3(0.02,0.025,0.04), vec3(0.05,0.07,0.12), sst(-0.1, 0.6, up));
      float tree = sst(0.0, 0.02, fbm(vec3(d.z*6., d.y*2., 0.)) * 0.35 + 0.05 - up);
      c = mix(c, vec3(0.008,0.01,0.012), tree);
      float st = step(0.997, hash13(floor(d*700.))) * sst(0.05, 0.3, up);
      c += st*0.6;
      gl_FragColor = vec4(c, 1.); }` }));
  scene.add(sky);
  // far garden lights (become bokeh discs)
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(rnd() < 0.6 ? '#ffb469' : '#bcd7ff').multiplyScalar(3 + rnd() * 4) })); m.position.set(-4 + rnd() * 8, 25 + rnd() * 30, -25 + rnd() * 50); scene.add(m); }
}

// ---------- macro set: toe hairs (setae) touching the wall ----------
const SET = V(0, 0, 200);
const setG = new THREE.Group(); setG.position.copy(SET); scene.add(setG);
const setaMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), 'seta', { uDirtS: U(0), uGlowS: U(0) }, `
  float n = vnoise(vRest.xyz*40.);
  col = mix(vec3(0.42,0.4,0.36), vec3(0.6,0.57,0.5), n);
  float tip = 1.0 - sst(0.0, 0.25, vRest.y);
  emit += vec3(0.35,0.7,1.0) * tip * uGlowS * 1.5;
  float rimF = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
  emit += vec3(0.55,0.7,0.9) * rimF * 0.12;
  col = mix(col, vec3(0.3,0.26,0.2), uDirtS*0.4*tip);
  rough = 0.45;`);
function setaGeo(detail) {
  const parts = [];
  const trunk = new THREE.CatmullRomCurve3([V(0, 1.45, 0), V(0.0, 1.0, 0), V(0.07, 0.45, 0), V(0.16, 0.16, 0)]);
  const tg = new THREE.TubeGeometry(trunk, detail ? 24 : 10, 0.024, detail ? 8 : 5); parts.push(tg);
  const nb = detail ? 12 : 7;
  for (let b = 0; b < nb; b++) {
    const a = b / nb * Math.PI * 2 + 0.3, r = 0.06 + 0.03 * ((b * 7) % 3);
    const end = V(0.16 + Math.cos(a) * r + 0.04, 0.03, Math.sin(a) * r);
    const c = new THREE.CatmullRomCurve3([V(0.16, 0.16, 0), V(0.16 + Math.cos(a) * r * 0.4, 0.1, Math.sin(a) * r * 0.4), end]);
    parts.push(new THREE.TubeGeometry(c, detail ? 8 : 4, 0.0075, detail ? 6 : 4));
    if (detail) {
      for (let s = 0; s < 8; s++) {
        const a2 = a + (s - 3.5) * 0.28, r2 = 0.03;
        const e2 = end.clone().add(V(Math.cos(a2) * r2, -0.022, Math.sin(a2) * r2));
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([end, end.clone().lerp(e2, 0.5).add(V(0, 0.004, 0)), e2]), 4, 0.0022, 4));
        const pl = new THREE.CircleGeometry(0.008, 3); pl.rotateX(-Math.PI / 2); pl.rotateY(-a2); pl.translate(e2.x, 0.006, e2.z); parts.push(pl);
      }
    } else { const pl = new THREE.CircleGeometry(0.02, 3); pl.rotateX(-Math.PI / 2); pl.rotateY(-a); pl.translate(end.x, 0.026, end.z); parts.push(pl); }
  }
  return restify(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), [0, 0, 0]);
}
const setaInst = (() => {
  const g = setaGeo(false), pos = [];
  for (let x = -2.6; x <= 2.6; x += 0.1) for (let z = -2.6; z <= 2.6; z += 0.1) { if (Math.hypot(x, z) < 0.08 || (z > 0.08 && Math.abs(x - 0.15) < 0.32 && z < 2.0)) continue; pos.push([x + (rnd() - 0.5) * 0.05, z + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.3, 0.9 + rnd() * 0.2]); }
  const im = new THREE.InstancedMesh(g, setaMat, pos.length); im.userData.pos = pos; im.frustumCulled = false; setG.add(im); return im;
})();
const heroSeta = new THREE.Mesh(setaGeo(true), setaMat); setG.add(heroSeta);
// the lamella skin above (ceiling) and the wall surface below (floor with molecule bumps)
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 8, 1, 1), patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }), 'ceil', {}, `
  vec3 P = vWorld; float n = fbm(P*3.); col = mix(vec3(0.35,0.36,0.38), vec3(0.55,0.55,0.55), n); bh = n; bs = 0.05;`));
ceil.rotation.x = Math.PI / 2; ceil.position.y = 1.45; setG.add(ceil);
const floorM = new THREE.Mesh(new THREE.PlaneGeometry(8, 8, 1, 1), patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), 'sfloor', {}, `
  vec3 P = vWorld; vec4 w = worley(P*vec3(4.,1.,4.)); float n = fbm(P*12.);
  col = mix(vec3(0.42,0.38,0.33), vec3(0.6,0.55,0.48), n*0.7 + w.z*0.3); col *= 0.75 + 0.25*sst(0.0, 0.15, w.y-w.x);
  bh = n + w.x*0.6; bs = 0.03;`));
floorM.rotation.x = -Math.PI / 2; setG.add(floorM);
// molecules of the wall under the hero hair, and the pull between them and the hair tips
const atoms = (() => {
  const g = new THREE.SphereGeometry(0.0075, 10, 8), pos = [];
  for (let i = -18; i <= 22; i++) for (let j = -20; j <= 20; j++) { const x = 0.2 + i * 0.016 + (j % 2) * 0.008, z = j * 0.0139; pos.push([x, z]); }
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#8fa7c4', roughness: 0.25, metalness: 0.1, emissive: '#2a4f8a', emissiveIntensity: 0.4 }), pos.length);
  const m = new THREE.Matrix4(); pos.forEach(([x, z], k) => { m.makeTranslation(x, 0.006, z); im.setMatrixAt(k, m); }); im.visible = false; setG.add(im); return im;
})();
const bonds = (() => {
  const pts = []; const b = heroSeta.geometry; // spatula plates: pick ends of the fine stalks
  for (let k = 0; k < 96; k++) { const a = Math.floor(k / 8) / 12 * Math.PI * 2 + 0.3, r = 0.06 + 0.03 * ((Math.floor(k / 8) * 7) % 3); const end = V(0.2 + Math.cos(a) * r, 0, Math.sin(a) * r); const a2 = a + ((k % 8) - 3.5) * 0.28; const e = end.add(V(Math.cos(a2) * 0.03, 0, Math.sin(a2) * 0.03)); pts.push(e.x, 0.006, e.z, e.x, 0.013, e.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fe3ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); setG.add(l); return l;
})();
const glowDots = (() => { const n = 96, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); const src = bonds.geometry.attributes.position.array; for (let i = 0; i < n; i++) { p[i * 3] = src[i * 6]; p[i * 3 + 1] = 0.009; p[i * 3 + 2] = src[i * 6 + 2]; } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#bdf0ff', size: 0.02, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); setG.add(m); return m; })();
// dust grains
const dust = (() => {
  const g = new THREE.IcosahedronGeometry(0.06, 1); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)); v.multiplyScalar(0.7 + 0.6 * Math.abs(Math.sin(v.x * 90) * Math.cos(v.y * 70 + v.z * 50))); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
  const n = 70, im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#7a6a55', roughness: 1 }), n); im.frustumCulled = false;
  im.userData.d = Array.from({ length: n }, () => ({ x: (rnd() - 0.5) * 1.8 + 0.1, z: 2.0 + rnd() * 0.6, y: 0.08 + rnd() * 0.9, s: 0.5 + rnd() * 1.3, r: rnd() * 6, vx: (rnd() - 0.5) * 2, vy: 1.5 + rnd() * 2.5, vz: (rnd() - 0.5) * 2, delay: rnd() * 0.5 }));
  setG.add(im); return im;
})();
const setKey = new THREE.DirectionalLight('#dfe9ff', 0); setKey.position.set(SET.x - 3, SET.y + 4, SET.z + 4); setKey.target.position.copy(SET); scene.add(setKey, setKey.target);
const setRim = new THREE.DirectionalLight('#ffb070', 0); setRim.position.set(SET.x + 4, SET.y + 1, SET.z - 5); setRim.target.position.copy(SET); scene.add(setRim, setRim.target);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// bend: function(x, z) -> angle the hairs lean (around z); dirt: 0..1 dust stuck
function updateSetae(bendF) {
  const pos = setaInst.userData.pos;
  const A = new THREE.Matrix4(), B = new THREE.Matrix4();
  pos.forEach(([x, z, r, s], k) => { const b = bendF ? bendF(x, z) : 0; _e.set(0, r, b, 'YZX'); _q.setFromEuler(_e);
    A.compose(V(x, 1.45, z), _q, V(1, s, 1)); B.makeTranslation(0, -1.45, 0); _m.multiplyMatrices(A, B); setaInst.setMatrixAt(k, _m); });
  setaInst.instanceMatrix.needsUpdate = true;
}
updateSetae(null);

// ---------- owl talons ----------
const TAL = new THREE.Group(); scene.add(TAL); TAL.visible = false;
const featherMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), 'feather', {}, `
  vec3 P = vRest.xyz; float str = vnoise(vec3(P.x*8., P.y*90., P.z*90.)); float bar = sst(0.4, 0.6, vnoise(P*vec3(14.,6.,6.)));
  col = mix(vec3(0.75,0.62,0.45), vec3(0.42,0.3,0.2), bar*0.8) * (0.7 + 0.45*str); bh = str; bs = 0.01;`, { attr: true });
const toeMatO = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }), 'otoe', {}, `
  vec3 P = vRest.xyz; float sc = sst(0.0, 0.2, abs(fract(P.x*38.)-0.5)); col = mix(vec3(0.42,0.38,0.3), vec3(0.6,0.55,0.42), sc*0.8+vnoise(P*60.)*0.2); bh = sc; bs = 0.004;`, { attr: true });
const clawMat = new THREE.MeshPhysicalMaterial({ color: '#14110f', roughness: 0.18, clearcoat: 1 });
const leg = new THREE.Mesh(restify((() => { const g = new THREE.CylinderGeometry(0.11, 0.08, 0.7, 24, 8); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 + 0.12 * Math.sin(P.getY(i) * 40 + Math.atan2(P.getZ(i), P.getX(i)) * 9); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals(); g.translate(0, 0.35, 0); return g; })()), featherMat);
TAL.add(leg); leg.castShadow = true;
const otoes = [[0, 0.35, 0], [0.45, 0.25, 0], [-0.45, 0.25, 0], [Math.PI, 0.3, 0]].map(([ang, len]) => {
  const t = new Tube(16, 10, toeMatO, TAL); const claw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 12), clawMat); claw.castShadow = true; TAL.add(claw); return { t, claw, ang, len };
});
function poseTalons(grip) {
  otoes.forEach(o => {
    const dir = V(Math.cos(o.ang), 0, Math.sin(o.ang));
    const pts = []; let p = V(0, 0.02, 0), th = -0.25;
    for (let i = 0; i < 16; i++) { pts.push(p.clone()); const s = i / 15; th += (0.05 + grip * 0.16) * (s > 0.3 ? 1 : 0.3); p = p.clone().addScaledVector(dir, Math.cos(th) * o.len / 15).add(V(0, -Math.sin(th) * o.len / 15, 0)); }
    o.t.set(pts, V(0, 1, 0).addScaledVector(dir, 0.1), s => 0.038 - 0.012 * s, s => 0.034 - 0.01 * s, o.ang * 3);
    const end = pts[15], T = end.clone().sub(pts[14]).normalize();
    o.claw.position.copy(end).addScaledVector(T, 0.05);
    const curl = T.clone().applyAxisAngle(V(-dir.z, 0, dir.x), 0.5 + grip * 0.6);
    o.claw.quaternion.setFromUnitVectors(V(0, 1, 0), curl);
  });
}
poseTalons(0);
// soft wing shadow that sweeps over the wall
const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(128, 128, 128, 60, 0, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
const owlShadow = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
owlShadow.rotation.x = -Math.PI / 2; owlShadow.position.y = 0.02; scene.add(owlShadow);
