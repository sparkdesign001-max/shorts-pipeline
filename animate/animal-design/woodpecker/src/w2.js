
// ---------- SDF tools (body mesh) ----------
function roundCone(a, b, r1, r2) {
  const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const yy = px * ba[0] + py * ba[1] + pz * ba[2], zz = yy - l2;
    const qx = px * l2 - ba[0] * yy, qy = py * l2 - ba[1] * yy, qz = pz * l2 - ba[2] * yy;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}
function ellipsoid(c, r, deg = 0, yaw = 0) {
  const cs = Math.cos(-deg * Math.PI / 180), sn = Math.sin(-deg * Math.PI / 180), cy = Math.cos(-yaw * Math.PI / 180), sy = Math.sin(-yaw * Math.PI / 180);
  return (x, y, z) => {
    let px = x - c[0], py = y - c[1], pz = z - c[2];
    const qx = px * cy - pz * sy, qz = px * sy + pz * cy; px = qx; pz = qz;
    const lx = px * cs - py * sn, ly = px * sn + py * cs;
    const k0 = Math.hypot(lx / r[0], ly / r[1], pz / r[2]), k1 = Math.hypot(lx / (r[0] * r[0]), ly / (r[1] * r[1]), pz / (r[2] * r[2]));
    return k0 * (k0 - 1) / (k1 || 1e-9);
  };
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function sdfOf(list) { return (x, y, z) => { let d = 1e9; for (const [f, k, m] of list) { const v = m ? f(x, y, Math.abs(z)) : f(x, y, z); d = d > 1e8 ? v : smin(d, v, k); } return d; }; }
function field(sdf, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[i + nx * (j + ny * k)] = sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  return { F, nx, ny, nz, min, h, sdf };
}
function nets(fd, inset = 0) {
  const { F, nx, ny, nz, min, h, sdf } = fd;
  const val = (i, j, k) => F[i + nx * (j + ny * k)] + inset;
  const cid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const pos = [], nor = [], idx = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const o = corners[c]; cv[c] = val(i + o[0], j + o[1], k + o[2]); if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]), A = corners[a], B = corners[b];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++;
    }
    const x = min[0] + (i + sx / n) * h, y = min[1] + (j + sy / n) * h, z = min[2] + (k + sz / n) * h;
    cid[i + (nx - 1) * (j + (ny - 1) * k)] = pos.length / 3; pos.push(x, y, z);
    const e = h * 0.5, gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / gl, gy / gl, gz / gl);
  }
  const C = (i, j, k) => cid[i + (nx - 1) * (j + (ny - 1) * k)];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = val(i, j, k) < 0;
    if (v0 !== (val(i + 1, j, k) < 0)) { const a = C(i, j - 1, k - 1), b = C(i, j, k - 1), c = C(i, j, k), d = C(i, j - 1, k); if (a >= 0 && b >= 0 && c >= 0 && d >= 0) v0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
    if (v0 !== (val(i, j + 1, k) < 0)) { const a = C(i - 1, j, k - 1), b = C(i - 1, j, k), c = C(i, j, k), d = C(i, j, k - 1); if (a >= 0 && b >= 0 && c >= 0 && d >= 0) v0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
    if (v0 !== (val(i, j, k + 1) < 0)) { const a = C(i - 1, j - 1, k), b = C(i, j - 1, k), c = C(i, j, k), d = C(i - 1, j, k); if (a >= 0 && b >= 0 && c >= 0 && d >= 0) v0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const rest = new Float32Array(pos.length / 3 * 4);
  for (let i = 0; i < pos.length / 3; i++) rest.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3 + 1]], i * 4);
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 4));
  g.setIndex(idx);
  return g;
}
const restify = (g, off = [0, 0, 0], dors = null) => { const P = g.attributes.position, N = g.attributes.normal, r = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) r.set([P.getX(i) + off[0], P.getY(i) + off[1], P.getZ(i) + off[2], dors ?? N.getY(i)], i * 4); g.setAttribute('aRest', new THREE.BufferAttribute(r, 4)); return g; };

// ---------- dynamic tube (limbs, toes, tail, tongue): rings of an ellipse along a centre line ----------
// rest coordinates: aRest.x = rest0 + distance along, aRest.yz = ring offset, aRest.w = dorsal factor (sin of ring angle)
class Tube {
  constructor(nAlong, nRad, mat, parent) {
    this.na = nAlong; this.nr = nRad;
    const n = nAlong * (nRad + 1);
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.rest = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('aRest', new THREE.BufferAttribute(this.rest, 4));
    const idx = [];
    for (let i = 0; i < nAlong - 1; i++) for (let j = 0; j < nRad; j++) { const a = i * (nRad + 1) + j, b = a + nRad + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setIndex(idx);
    this.geo = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    if (parent) parent.add(this.mesh);
  }
  // pts: array (nAlong) of Vector3 centres; up: preferred dorsal direction (Vector3 or array); rw/rh: functions of u (0..1) or arrays; rest0: rest x offset
  set(pts, up, rw, rh, rest0 = 0, restScale = 1) {
    const na = this.na, nr = this.nr, T = new THREE.Vector3(), S = new THREE.Vector3(), Up = new THREE.Vector3(), N = new THREE.Vector3();
    let along = 0;
    for (let i = 0; i < na; i++) {
      const p = pts[i];
      if (i < na - 1) T.subVectors(pts[i + 1], p); else T.subVectors(p, pts[i - 1]);
      if (i > 0 && i < na - 1) T.subVectors(pts[i + 1], pts[i - 1]);
      T.normalize();
      const u0 = Array.isArray(up) ? up[i] : up;
      S.crossVectors(T, u0); if (S.lengthSq() < 1e-8) S.set(0, 0, 1); S.normalize(); Up.crossVectors(S, T).normalize();
      if (i > 0) along += p.distanceTo(pts[i - 1]);
      const u = i / (na - 1), a = typeof rw === 'function' ? rw(u) : rw[i], b = typeof rh === 'function' ? rh(u) : rh[i];
      for (let j = 0; j <= nr; j++) {
        const th = j / nr * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), k = (i * (nr + 1) + j);
        this.pos[k * 3] = p.x + S.x * c * a + Up.x * s * b; this.pos[k * 3 + 1] = p.y + S.y * c * a + Up.y * s * b; this.pos[k * 3 + 2] = p.z + S.z * c * a + Up.z * s * b;
        N.set(0, 0, 0).addScaledVector(S, c * b).addScaledVector(Up, s * a).normalize();
        this.nor[k * 3] = N.x; this.nor[k * 3 + 1] = N.y; this.nor[k * 3 + 2] = N.z;
        this.rest[k * 4] = rest0 + along * restScale; this.rest[k * 4 + 1] = s * b; this.rest[k * 4 + 2] = c * a; this.rest[k * 4 + 3] = s;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.geo.attributes.aRest.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}
function curvePts(ctrl, n) { const c = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal'); return c.getSpacedPoints(n - 1); }
