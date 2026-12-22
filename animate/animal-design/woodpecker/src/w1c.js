
// ---------- morning forest: sun, sky haze, the old tree (vertical trunk along +y at the origin) ----------
const R = 0.7;                                  // trunk radius (1 unit ~ 45 cm, the bird is about 1 unit long)
const FOGC = new THREE.Color('#9fb3a6');
scene.background = FOGC.clone();
const hemi = new THREE.HemisphereLight('#d8e6ff', '#4a3c26', 0.75); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2b8', 3.2); sun.position.set(5, 9, 7); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.002;
{ const c = sun.shadow.camera; c.left = -1.2; c.right = 1.2; c.top = 1.2; c.bottom = -1.2; c.near = 0.1; c.far = 30; }
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#bcd2ff', 0.6); fill.position.set(-6, 2, 5); scene.add(fill);
const rimL = new THREE.DirectionalLight('#fff0d0', 0.0); scene.add(rimL, rimL.target);
const key = new THREE.SpotLight('#fff1dc', 0, 6, 0.5, 0.8, 1.0); scene.add(key, key.target);

// bark: deep vertical furrows between corky plates, moss on the shady side, lichen, plus a peck hole
const barkU = { uHoleC: U(V(0, 3.31, R)), uHoleR: U(0.0), uBarkS: U(1) };
const barkFrag = `
  vec3 P = vWorld;
  float ang = atan(P.x, P.z); float rr = length(P.xz);
  vec2 bc = vec2(ang * ${R.toFixed(2)}, P.y);
  vec3 q = vec3(bc.x * 7.0, bc.y * 1.6, 0.0);
  q.x += (fbm(vec3(bc * vec2(2.0, 0.7), 3.0)) - 0.5) * 2.2;
  vec4 w = worley(q);
  float plate = sst(0.0, 0.32, w.y - w.x);
  float aa = 1.0 - sst(0.003, 0.02, length(fwidth(P)));
  float fine = mix(0.5, vnoise(vec3(bc * vec2(90., 30.), 1.)) * 0.6 + vnoise(vec3(bc * vec2(260., 120.), 2.)) * 0.4, aa);
  float flake = sst(0.55, 0.75, vnoise(vec3(bc * vec2(18., 9.), 5.)));
  vec3 c = mix(vec3(0.2,0.16,0.12), vec3(0.47,0.41,0.34), plate * (0.65 + 0.35 * w.z));
  c = mix(c, vec3(0.56,0.52,0.46), flake * plate * 0.5);
  c *= 0.78 + 0.32 * fine;
  // moss in the furrows and on the north side, pale lichen rosettes on the plates
  float moss = sst(0.35, 0.75, fbm(vec3(bc * 3.0, 7.0))) * (1.0 - plate * 0.6) * sst(0.5, -0.4, sin(ang + 0.6));
  c = mix(c, mix(vec3(0.16,0.25,0.07), vec3(0.3,0.4,0.12), fine), moss * 0.85);
  vec4 lw = worley(vec3(bc * 9.0, 11.0));
  float lich = sst(0.32, 0.18, lw.x) * step(0.72, lw.z) * plate;
  c = mix(c, vec3(0.62,0.68,0.55) * (0.8 + 0.3 * fine), lich * 0.8);
  bh = plate * 1.4 + fine * 0.5 + flake * plate * 0.4 + lich * 0.3; bs = 0.022;
  rough = 0.9;
  // fresh peck hole: pale chipped rim, dark inside
  if (uHoleR > 0.0) {
    vec3 hd = P - uHoleC; hd.z *= 0.0; float dh = length(vec2(hd.x * 1.1, hd.y * 0.85));
    float chew = (vnoise(P * 140.) - 0.5) * 0.25 * uHoleR;
    float inside = 1.0 - sst(uHoleR - 0.004, uHoleR + 0.002, dh + chew);
    float rim = (1.0 - sst(uHoleR, uHoleR * 1.9 + 0.01, dh + chew)) * (1.0 - inside);
    vec3 fresh = mix(vec3(0.78,0.62,0.42), vec3(0.9,0.76,0.55), mix(0.5, vnoise(P * 300.), aa));
    c = mix(c, fresh, rim * 0.95);
    float deep = sst(uHoleR, 0.0, dh);
    c = mix(c, mix(vec3(0.32,0.2,0.1), vec3(0.06,0.035,0.02), deep), inside);
    bh = mix(bh, -1.5 - deep * 3.0 + vnoise(P * 220.) * 0.6 * aa, inside) + rim * vnoise(P * 400.) * 0.6 * aa;
    rough = mix(rough, 0.95, rim + inside);
  }
  col = c * uBarkS;`;
const barkMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 'bark', barkU, barkFrag);
// trunk geometry with real furrows (displaced), so the silhouette is rough too
function trunkGeo(r, h, y0, segR, segH, seedOff = 0) {
  const g = new THREE.CylinderGeometry(r, r * 1.04, h, segR, segH, true); g.translate(0, y0 + h / 2, 0);
  const P = g.attributes.position;
  const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seedOff) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (hsh(ix, iy) * (1 - sx) + hsh(ix + 1, iy) * sx) * (1 - sy) + (hsh(ix, iy + 1) * (1 - sx) + hsh(ix + 1, iy + 1) * sx) * sy; };
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), rr = Math.hypot(x, z);
    const u = a * r * 7 + (vn(a * r * 2, y * 0.7) - 0.5) * 2.2;
    const fur = Math.pow(Math.abs(Math.sin(u * Math.PI * 0.5)), 0.35);
    const d = rr * (1 + 0.025 * fur + 0.02 * (vn(a * 3, y * 0.5) - 0.5));
    P.setXYZ(i, x / rr * d, y, z / rr * d);
  }
  g.computeVertexNormals(); return g;
}
const trunk = new THREE.Mesh(trunkGeo(R, 30, -8, 220, 420), barkMat); trunk.receiveShadow = true; trunk.castShadow = true; scene.add(trunk);
// a side branch stub up high (gives the tree scale)
const stub = new THREE.Mesh(trunkGeo(0.16, 2.2, 0, 40, 40, 3), barkMat); stub.rotation.z = -1.1; stub.position.set(0.55, 5.2, 0.15); stub.castShadow = true; scene.add(stub);

// forest behind: more trunks fading into the haze, light shafts
const far = new THREE.Group(); scene.add(far);
{
  const farMat = new THREE.MeshStandardMaterial({ color: '#4e463c', roughness: 1 });
  const g0 = trunkGeo(1, 30, -8, 32, 30, 7);
  const spots = [[-2.6, -3.5, 0.55], [2.9, -4.5, 0.7], [-5.5, -8, 0.9], [5.2, -9, 0.8], [-1.0, -11, 0.75], [1.8, -15, 1.0], [-8, -14, 1.1], [8.5, -16, 1.0], [-4, -20, 1.2], [4, -24, 1.3], [-11, -24, 1.2], [12, -22, 1.1], [0, -28, 1.4], [-3.8, 3.5, 0.5], [4.5, 2.8, 0.45]];
  spots.forEach(([x, z, r]) => { const m = new THREE.Mesh(g0, farMat); m.scale.set(r, 1, r); m.position.set(x, 0, z); far.add(m); });
  // canopy suggestion: dark leaf clumps high up
}
scene.fog = new THREE.FogExp2(FOGC, 0.055);
const shaftTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(0.5, 'rgba(255,236,190,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const g2 = g.createLinearGradient(0, 0, 0, 256); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.25, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = g2; g.fillRect(0, 0, 64, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const shafts = new THREE.Group(); scene.add(shafts);
for (let i = 0; i < 9; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + rnd() * 1.8, 26), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.12 + rnd() * 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  m.position.set(-9 + i * 2.3 + rnd(), 6, -6 - rnd() * 10); m.rotation.z = 0.45; m.rotation.y = (rnd() - 0.5) * 0.4; shafts.add(m);
}
// floating pollen / dust in the sun
const motes = (() => { const n = 400, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * 5; p[i * 3 + 1] = 1 + rnd() * 5; p[i * 3 + 2] = R + rnd() * 4; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff1cf', size: 0.012, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(m); return m; })();

// leafy sprays in the foreground (blurred by the depth of field)
const leafMat = patchMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide }), 'leaf', {}, `
  vec2 uv = vRest.xy; float vein = 1.0 - sst(0.0, 0.012, abs(uv.x));
  col = mix(vec3(0.16,0.3,0.07), vec3(0.34,0.5,0.12), vnoise(vRest.xyz*30.+vRest.w*7.)); col = mix(col, vec3(0.5,0.6,0.25), vein*0.6); bh = vein; bs = 0.004;
  emit += vec3(0.25,0.4,0.05) * 0.15;`, { attr: true });
function leafGeo() {
  const g = new THREE.PlaneGeometry(0.34, 0.42, 6, 8); const P = g.attributes.position, rest = new Float32Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) + 0.21; const w = Math.sin(Math.PI * clamp(y / 0.42)) * 0.17 * (1 - y / 0.6) + 0.002; P.setXYZ(i, x / 0.17 * w, y, -Math.abs(x) * 0.35 + y * y * 0.4); rest.set([x / 0.17 * w, y, 0, 0], i * 4); }
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4)); g.computeVertexNormals(); return g;
}
const leaves = new THREE.Group(); scene.add(leaves);
function spray(pts, n, s = 1) {
  const lg = leafGeo(); const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
  const st = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.012 * s, 6), new THREE.MeshStandardMaterial({ color: '#3a2b1c', roughness: 0.9 })); leaves.add(st);
  for (let i = 0; i < n; i++) { const u = 0.15 + rnd() * 0.85, p = c.getPoint(u); const l = new THREE.Mesh(lg, leafMat); l.position.copy(p); l.rotation.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28); l.scale.setScalar((0.7 + rnd() * 0.6) * s); l.castShadow = true; leaves.add(l); }
}
spray([[-2.2, 1.6, 2.6], [-1.4, 2.0, 2.4], [-0.9, 2.2, 2.7]], 16);
spray([[2.4, 4.4, 2.2], [1.6, 4.1, 2.5], [1.0, 4.3, 2.9]], 16);
spray([[-2.4, 3.9, 1.4], [-1.6, 3.6, 1.7]], 10);
