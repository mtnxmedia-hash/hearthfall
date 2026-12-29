// Finds a way round walls and buildings, and through gates. Cells are one metre.
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export class Paths {
  constructor(x0, z0, w, h) { Object.assign(this, { x0, z0, w, h, cell: new Uint8Array(w * h), ver: 0, areas: {} }); const n = w * h; this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint32Array(n); this.shut = new Uint32Array(n); this.run = 0; }
  has(x, z) { return x > this.x0 + 1 && z > this.z0 + 1 && x < this.x0 + this.w - 2 && z < this.z0 + this.h - 2; }
  at(x, z) { return Math.floor(z - this.z0) * this.w + Math.floor(x - this.x0); }
  /** rects: {x, z, rot, hx, hz, k}. k 1 is solid, 2 is a wall; 10 + team is that team's shut gate. */
  build(rects, pad = 0.34) {
    this.cell.fill(0); this.areas = {}; this.ver++;
    for (const r of [...rects].sort((a, b) => (b.k > 9) - (a.k > 9) || a.k - b.k)) { const c = Math.cos(r.rot), s = Math.sin(r.rot), m = Math.hypot(r.hx, r.hz) + 1.5; for (let j = Math.floor(r.z - m - this.z0); j <= r.z + m - this.z0; j++) for (let i = Math.floor(r.x - m - this.x0); i <= r.x + m - this.x0; i++) { if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue; const dx = i + 0.5 + this.x0 - r.x, dz = j + 0.5 + this.z0 - r.z; if (Math.abs(dx * c - dz * s) <= r.hx + pad && Math.abs(dx * s + dz * c) <= r.hz + pad) this.cell[j * this.w + i] = r.k; } }
  }
  ok(i, team) { const c = this.cell[i]; return c === 0 || c === 10 + team; }
  /** Which connected area each cell belongs to, for one team. */
  area(team) {
    if (this.areas[team]) return this.areas[team]; const P = this.pool ||= {}, a = P[team] ||= new Int32Array(this.w * this.h), q = P.q ||= new Int32Array(this.w * this.h), W = this.w; a.fill(0); let id = 0;
    for (let s = 0; s < a.length; s++) { if (a[s] || !this.ok(s, team)) continue; let h = 0, t = 0; q[t++] = s; a[s] = ++id; while (h < t) { const i = q[h++], x = i % W; const C = this.cell, k = 10 + team; let n = i - 1, c; if (x && !a[n] && ((c = C[n]) === 0 || c === k)) { a[n] = id; q[t++] = n; } n = i + 1; if (x < W - 1 && !a[n] && ((c = C[n]) === 0 || c === k)) { a[n] = id; q[t++] = n; } n = i - W; if (n >= 0 && !a[n] && ((c = C[n]) === 0 || c === k)) { a[n] = id; q[t++] = n; } n = i + W; if (n < a.length && !a[n] && ((c = C[n]) === 0 || c === k)) { a[n] = id; q[t++] = n; } } }
    return this.areas[team] = a;
  }
  /** The nearest open cell to a point, preferring the side the walker comes from. */
  free(x, z, team, sx = x, sz = z) { const i = this.at(x, z); if (this.ok(i, team)) return i; const X = i % this.w, Z = (i / this.w) | 0; for (let r = 1; r < 10; r++) { let b = -1, bd = 1e9; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const u = X + dx, v = Z + dz; if (u < 0 || v < 0 || u >= this.w || v >= this.h) continue; const n = v * this.w + u; if (!this.ok(n, team)) continue; const d = Math.hypot(u + this.x0 - sx, v + this.z0 - sz); if (d < bd) { bd = d; b = n; } } if (b >= 0) return b; } return -1; }
  joined(ax, az, bx, bz, team) { const a = this.free(ax, az, team, bx, bz), b = this.free(bx, bz, team, ax, az), k = this.area(team); return a >= 0 && b >= 0 && k[a] === k[b]; }
  /** True when a straight walk meets nothing solid. The last stretch forgives a building, so people can reach its side, but never a town wall. */
  clear(ax, az, bx, bz, team, slack = 0) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.45); for (let k = 1; k <= n; k++) { const left = d * (1 - k / n), x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (slack && left < 1.2) return true; if (!this.has(x, z)) continue; const i = this.at(x, z); if (!this.ok(i, team) && !(left < slack && this.cell[i] === 1)) return false; } return true; }
  /** Corner points from a to b, or null when there is no way through. */
  find(ax, az, bx, bz, team, raw) {
    const s = this.free(ax, az, team), e = this.free(bx, bz, team, ax, az); if (s < 0 || e < 0) return null; const ar = this.area(team); if (ar[s] !== ar[e]) return null; if (s === e) return [];
    const W = this.w, ex = e % W, ez = (e / W) | 0, run = ++this.run, heap = [], F = []; const H = i => { const dx = Math.abs(i % W - ex), dz = Math.abs(((i / W) | 0) - ez); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.15; };
    const push = (i, f) => { let k = heap.length; heap.push(i); F.push(f); while (k) { const p = (k - 1) >> 1; if (F[p] <= f) break; heap[k] = heap[p]; F[k] = F[p]; k = p; } heap[k] = i; F[k] = f; };
    const pop = () => { const t = heap[0], i = heap.pop(), f = F.pop(), n = heap.length; if (n) { let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; heap[k] = heap[c]; F[k] = F[c]; k = c; } heap[k] = i; F[k] = f; } return t; };
    this.g[s] = 0; this.seen[s] = run; this.from[s] = -1; push(s, H(s)); let got = false;
    while (heap.length) { const i = pop(); if (this.shut[i] === run) continue; this.shut[i] = run; if (i === e) { got = true; break; } const x = i % W, z = (i / W) | 0; for (const [dx, dz, c] of DIRS) { const u = x + dx, v = z + dz; if (u < 0 || v < 0 || u >= W || v >= this.h) continue; const n = v * W + u; if (this.shut[n] === run || !this.ok(n, team)) continue; if (dx && dz && (!this.ok(z * W + u, team) || !this.ok(v * W + x, team))) continue; const g = this.g[i] + c; if (this.seen[n] === run && g >= this.g[n]) continue; this.seen[n] = run; this.g[n] = g; this.from[n] = i; push(n, g + H(n)); } }
    if (!got) return null; const c = []; for (let i = e; i >= 0; i = this.from[i]) c.push([i % W + this.x0 + 0.5, ((i / W) | 0) + this.z0 + 0.5]); c.reverse(); if (raw) { const r = c.slice(); r.len = this.g[e]; return r; }
    const o = []; let k = 0; while (k < c.length - 1) { let j = Math.min(c.length - 1, k + 40); while (j > k + 1) { const q = Math.hypot(c[j][0] - c[k][0], c[j][1] - c[k][1]) || 1, px = (c[j][1] - c[k][1]) / q * 0.32, pz = (c[k][0] - c[j][0]) / q * 0.32; if (this.clear(c[k][0] + px, c[k][1] + pz, c[j][0] + px, c[j][1] + pz, team) && this.clear(c[k][0] - px, c[k][1] - pz, c[j][0] - px, c[j][1] - pz, team)) break; j--; } o.push(c[j]); k = j; } o.len = this.g[e]; return o;
  }
}
/** Do two lines cross? Used so nobody can be shoved through a wall. */
export function cross(ax, az, bx, bz, cx, cz, dx, dz) { const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px), a = o(ax, az, bx, bz, cx, cz), b = o(ax, az, bx, bz, dx, dz), c = o(cx, cz, dx, dz, ax, az), d = o(cx, cz, dx, dz, bx, bz); return a * b < 0 && c * d < 0; }
