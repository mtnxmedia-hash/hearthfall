// Walls, gates and buildings that break apart. The real model is cut into Voronoi pieces once, kept, and dropped piece by piece.
// Only a picture: it never blocks the way, changes a score or needs saving. Each player's game draws its own.
import * as THREE from 'three';

const STONE = new Set(['masonry', 'rock', 'plaster', 'slate']), W = 15; // numbers per corner: place 3, facing 3, picture 2, colour 3, surface 1, cut planes 3
const roll = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** scene, ground(x, z), material (the shared solid one), layers (names in order), pieces() from the quality dial, thud(x, y, z, size) for dust. */
export function fracture({ scene, ground, material, layers, pieces, thud = () => { } }) {
  const cache = new Map(), live = [], jobs = [], idle = [], KEEP = 14, stone = layers.map(n => STONE.has(n)), rock = Math.max(0, layers.indexOf('rock')), plank = Math.max(0, layers.indexOf('planks'));
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);

  const meshes = grp => { const out = []; grp.updateMatrixWorld(true); const inv = grp.matrixWorld.clone().invert(); grp.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.attributes.aLay && o.visible) out.push({ g: o.geometry, m: inv.clone().multiply(o.matrixWorld), c: o.material.color }); }); return out; };
  const nameOf = (ms, n) => n + '|' + ms.map(o => o.g.uuid + o.c.getHexString() + [0, 5, 10, 12, 13, 14].map(i => Math.round(o.m.elements[i] * 8)).join()).join('|');

  /** Cuts a model, a little at a time. Yields often so no single frame pays for it. */
  function* cut(ms, n, key) {
    const box = new THREE.Box3(), b1 = new THREE.Box3(); for (const o of ms) { o.g.computeBoundingBox(); box.union(b1.copy(o.g.boundingBox).applyMatrix4(o.m)); }
    let h = 7; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const r = roll(h), sz = box.getSize(new THREE.Vector3()), seeds = [], gap = Math.cbrt(sz.x * sz.y * sz.z / n) * 0.62;
    for (let t = 0; seeds.length < n && t < n * 30; t++) { const p = [box.min.x + r() * sz.x, box.min.y + Math.pow(r(), 0.85) * sz.y, box.min.z + r() * sz.z]; if (seeds.every(s => Math.hypot(s[0] - p[0], s[1] - p[1], s[2] - p[2]) > gap * (1 - t / (n * 30)))) seeds.push(p); }
    const near = (x, y, z) => { let b = 0, d = 1e9; for (let i = 0; i < seeds.length; i++) { const s = seeds[i], e = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
    const out = seeds.map(() => ({ v: [], ix: 0 })), total = ms.reduce((s, o) => s + (o.g.index ? o.g.index.count : o.g.attributes.position.count) / 3, 0), small = total > 9000 ? 0.03 : 0.004; let work = 0;
    const put = (c, a) => { out[c].v.push(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11]); };
    const done = (poly, c, thick, layer) => {
      for (let i = 2; i < poly.length; i++) { put(c, poly[0]); put(c, poly[i - 1]); put(c, poly[i]); }
      const A = poly[0], B = poly[1], C = poly[2], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2]; let area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; const rim = poly.some((a, i) => { const b = poly[(i + 1) % poly.length]; return a[12] >= 0 && (a[12] === b[12] || a[12] === b[13]) || a[13] >= 0 && (a[13] === b[12] || a[13] === b[13]); });
      if (area < small && !rim) return; // the inside skin, and the broken face where the cut ran through
      const into = a => { const o = a.slice(); o[0] -= a[3] * thick; o[1] -= a[4] * thick; o[2] -= a[5] * thick; o[3] = -a[3]; o[4] = -a[4]; o[5] = -a[5]; o[11] = layer; o[8] *= 0.8; o[9] *= 0.8; o[10] *= 0.8; return o; }, I = poly.map(into);
      for (let i = 2; i < I.length; i++) { put(c, I[0]); put(c, I[i]); put(c, I[i - 1]); }
      if (rim) for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, a = poly[i], b = poly[j]; if (!(a[12] >= 0 && (a[12] === b[12] || a[12] === b[13]) || a[13] >= 0 && (a[13] === b[12] || a[13] === b[13]))) continue;
        const a2 = I[i], b2 = I[j], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2]; let nx = ey * a[5] - ez * a[4], ny = ez * a[3] - ex * a[5], nz = ex * a[4] - ey * a[3]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const L = Math.hypot(ex, ey, ez) / 1.5, e = (p, x, y) => [p[0], p[1], p[2], nx, ny, nz, x, y, 0.62, 0.6, 0.56, layer], P = e(a, a[0] + a[2], a[1]), Q = e(b, a[0] + a[2] + L, a[1]), R = e(b2, a[0] + a[2] + L, a[1] + thick / 1.5), S = e(a2, a[0] + a[2], a[1] + thick / 1.5); for (const w of [P, S, Q, Q, S, R]) put(c, w); }
    };
    const split = (poly, deep, thick, layer) => {
      let mx = 0, my = 0, mz = 0; for (const a of poly) { mx += a[0]; my += a[1]; mz += a[2]; } mx /= poly.length; my /= poly.length; mz /= poly.length; const own = poly.map(a => near(a[0] + (mx - a[0]) * 0.01, a[1] + (my - a[1]) * 0.01, a[2] + (mz - a[2]) * 0.01)); // a touch inside, so a corner lying on a cut counts for its own side
      let j = own.findIndex(o => o !== own[0]); if (j < 0 || deep > 14) return done(poly, own[0], thick, layer);
      const A = seeds[own[0]], B = seeds[own[j]], nx = B[0] - A[0], ny = B[1] - A[1], nz = B[2] - A[2], d = (nx * (A[0] + B[0]) + ny * (A[1] + B[1]) + nz * (A[2] + B[2])) / 2, id = Math.min(own[0], own[j]) * 64 + Math.max(own[0], own[j]), left = [], right = [], side = poly.map(a => a[0] * nx + a[1] * ny + a[2] * nz - d);
      for (let i = 0; i < poly.length; i++) { const k = (i + 1) % poly.length, a = poly[i], b = poly[k], s = side[i], t = side[k]; if (s <= 0) left.push(a); if (s > 0) right.push(a); if ((s <= 0) !== (t <= 0)) { const f = s / (s - t), p = a.map((x, e) => x + (b[e] - x) * f); p[11] = a[11]; const shared = a[12] >= 0 && (a[12] === b[12] || a[12] === b[13]) ? a[12] : a[13] >= 0 && (a[13] === b[12] || a[13] === b[13]) ? a[13] : -1; p[12] = id; p[13] = shared; p[14] = 0; left.push(p); right.push(p); } }
      if (left.length > 2) split(left, deep + 1, thick, layer); if (right.length > 2) split(right, deep + 1, thick, layer);
    };
    const nm = new THREE.Matrix3();
    for (const o of ms) {
      const g = o.g, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, Y = g.attributes.aLay, I = g.index, cnt = I ? I.count : P.count; nm.getNormalMatrix(o.m); const dye = [o.c.r, o.c.g, o.c.b].map(Math.sqrt);
      const corner = k => { const i = I ? I.getX(k) : k; v.fromBufferAttribute(P, i).applyMatrix4(o.m); v2.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); return [v.x, v.y, v.z, v2.x, v2.y, v2.z, U.getX(i), U.getY(i), C.getX(i) * dye[0], C.getY(i) * dye[1], C.getZ(i) * dye[2], Y.getX(i), -1, -1, 0]; };
      for (let k = 0; k < cnt; k += 3) { const a = corner(k), hard = stone[a[11]]; split([a, corner(k + 1), corner(k + 2)], 0, hard ? 0.26 : 0.07, hard ? rock : plank); if (++work % 120 === 0) yield; }
    }
    // one mesh for the whole building: every piece hangs on its own bone, so it is a single draw
    const full = out.filter(p => p.v.length > 36); let nv = 0; for (const p of full) nv += p.v.length / 12; const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 3), uv = new Float32Array(nv * 2), col = new Uint8Array(nv * 3), lay = new Uint8Array(nv), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), bits = []; let o = 0;
    for (const p of full) {
      const a = p.v, n = a.length / 12, b = new THREE.Box3().makeEmpty(); for (let i = 0; i < n; i++) b.expandByPoint(v.set(a[i * 12], a[i * 12 + 1], a[i * 12 + 2])); const mid = b.getCenter(new THREE.Vector3()), half = b.getSize(new THREE.Vector3()).multiplyScalar(0.5), bone = bits.length; bits.push({ mid, half });
      for (let i = 0; i < n; i++, o++) { const k = i * 12; for (let e = 0; e < 3; e++) { pos[o * 3 + e] = a[k + e]; nor[o * 3 + e] = a[k + 3 + e] * 127; col[o * 3 + e] = Math.min(255, a[k + 8 + e] * 255); } uv[o * 2] = a[k + 6]; uv[o * 2 + 1] = a[k + 7]; lay[o] = a[k + 11]; si[o * 4] = bone; sw[o * 4] = 255; if (o % 9000 === 0) yield; } p.v = null;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('aLay', new THREE.BufferAttribute(lay, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
    return { g, bits, high: box.max.y - box.min.y, tris: nv / 3 };
  }

  const ask = (grp, n) => { const ms = meshes(grp); if (!ms.length) return null; const key = nameOf(ms, n); let e = cache.get(key); if (e) { cache.delete(key); cache.set(key, e); return e; } e = { ready: null, used: 0 }; cache.set(key, e); jobs.push({ e, it: cut(ms, n, key) }); for (const [k, x] of cache) { if (cache.size <= KEEP) break; if (x !== e && !x.used && x.ready) { x.ready.g.dispose(); cache.delete(k); } } return e; };
  const drop = f => { if (f.mesh) { scene.remove(f.mesh); f.mesh.skeleton.dispose(); } if (f.wait) scene.remove(f.wait); f.e.used--; live.splice(live.indexOf(f), 1); };
  function start(f) {
    const R = f.e.ready, bones = R.bits.map(() => new THREE.Bone()), inv = R.bits.map(b => new THREE.Matrix4().makeTranslation(-b.mid.x, -b.mid.y, -b.mid.z)), sk = new THREE.Skeleton(bones, inv), m = f.mesh = new THREE.SkinnedMesh(R.g, material); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.bind(sk, new THREE.Matrix4()); m.name = 'rubble'; for (const b of bones) b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
    q0.setFromRotationMatrix(m0.extractRotation(f.at)); f.bits = R.bits.map((b, i) => { const p = b.mid.clone().applyMatrix4(f.at), dx = p.x - f.from.x, dz = p.z - f.from.z, l = Math.hypot(dx, dz) || 1, push = f.blow * (0.5 + Math.random()), k = b.mid.y / Math.max(1, R.high), e = b.half; const thin = e.x < e.y && e.x < e.z ? 0 : e.y < e.z ? 1 : 2;
      return { p, q: q0.clone(), v: new THREE.Vector3(dx / l * push + (Math.random() - 0.5) * 1.2, k * 0.8 * Math.random(), dz / l * push + (Math.random() - 0.5) * 1.2), w: new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 2.4), e, thin, wait: (1 - k) * 0.05 + k * 0.22 * Math.random(), still: 0, sunk: 0.12 + Math.random() * 0.3, hit: 0 }; });
    if (f.wait) { scene.remove(f.wait); f.wait = null; } scene.add(m); m.matrixWorld.identity(); pose(f, 1);
  }
  const pose = (f, k) => f.bits.forEach((b, i) => { const o = f.mesh.skeleton.bones[i]; o.matrixWorld.compose(b.p, b.q, v.copy(one).multiplyScalar(k)); });
  const reach = b => { const e = b.e; let s = 0; for (const [x, y, z, h] of [[1, 0, 0, e.x], [0, 1, 0, e.y], [0, 0, 1, e.z]]) s += Math.abs(v.set(x, y, z).applyQuaternion(b.q).y) * h; return s; };

  return {
    live, cache, jobs,
    /** Call when a building is first hurt: it is cut quietly while it still stands. */
    ready(b) { const n = pieces(); if (n && b.grp && !b.cutAt) { b.cutAt = 1; ask(b.grp, n); } },
    /** Call when it is destroyed, with its group still where it stood. from: who struck it. */
    fall(b, from) {
      const n = pieces(); if (!n || !b.grp || (b.prog ?? 1) < 0.5) return false; b.grp.updateMatrixWorld(true); const e = ask(b.grp, n); if (!e) return false; const max = n > 14 ? 5 : 3; while (live.length >= max) drop(live[0]);
      e.used++; const f = { e, at: b.grp.matrixWorld.clone(), from: { x: from?.x ?? b.x, z: from?.z ?? b.z }, blow: from ? 1.8 : 0.9, t: 0, bits: null, mesh: null, wait: null }; live.push(f);
      f.wait = b.grp; scene.add(b.grp); return true; // it stands for a frame or two more, so many at once never share one frame
    },
    tick(dt) {
      if (jobs.length) { const t0 = performance.now(); while (jobs.length && performance.now() - t0 < 1.8) { const j = jobs[0]; if (j.e.dead) { jobs.shift(); continue; } const s = j.it.next(); if (s.done) { j.e.ready = s.value; jobs.shift(); } } }
      let begun = 0; for (let n = live.length; n--;) {
        const f = live[n]; if (!f.bits) { if (!f.e.ready || begun) continue; begun = 1; start(f); } f.t += dt; const end = f.t > 11, k = end ? Math.max(0.01, 1 - (f.t - 11) / 2.4 * 0.35) : 1; if (f.t > 13.4) { drop(f); continue; } let moved = end;
        for (const b of f.bits) {
          if (end) { b.p.y -= dt * 0.55; continue; } if (b.still > 0.5 || f.t < b.wait) continue; moved = true; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const w = b.w.length(); if (w > 0.01) b.q.premultiply(q0.setFromAxisAngle(v.copy(b.w).divideScalar(w), w * dt));
          const low = ground(b.p.x, b.p.z) + reach(b) * (1 - b.sunk); if (b.p.y < low) {
            if (!b.hit && b.v.y < -2.5) thud(b.p.x, low - reach(b) * 0.7, b.p.z, Math.min(1.4, b.e.length())); b.hit = 1; b.p.y = low; b.v.y = b.v.y < -1.6 ? -b.v.y * 0.18 : 0; const g = Math.exp(-7 * dt); b.v.x *= g; b.v.z *= g; b.w.multiplyScalar(g);
            v2.set(b.thin === 0 ? 1 : 0, b.thin === 1 ? 1 : 0, b.thin === 2 ? 1 : 0).applyQuaternion(b.q); if (v2.y < 0) v2.negate(); q0.setFromUnitVectors(v2, up); const a = Math.acos(Math.min(1, v2.y)); if (a > 0.12) { q0.slerp(new THREE.Quaternion(), 1 - Math.min(1, dt * 3.2)); b.q.premultiply(q0); } // a slab ends up lying down, not on its edge
            if (Math.hypot(b.v.x, b.v.y, b.v.z) < 0.12 && a < 0.16) b.still += dt; else b.still = Math.max(0, b.still - dt * 0.5); if (f.t > 6) b.still = 1;
          }
        }
        if (moved) pose(f, k);
      }
    },
    clear() { while (live.length) drop(live[0]); },
  };
}
