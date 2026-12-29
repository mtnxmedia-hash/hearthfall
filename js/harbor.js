// The harbor on the home coast: the pier, where each ship lies, and how the open water between two countries works.
import * as THREE from 'three';
import { heightAt, shoreX, smooth, clamp } from './world.js';
import { model } from './models.js';
export const HZ = 10, HX = shoreX(HZ), PIER = { x0: HX - 20, x1: HX + 98, w: 2.1, y: 1.28 };
/** Where people wait before they walk out, and where they come ashore. */
export const FOOT = { x: HX - 23, z: HZ };
/** Ships lie on both sides of the pier with their bows to the sea. */
export const berth = i => ({ x: HX + 31 + 19 * Math.floor(i / 2), z: HZ + (i % 2 ? -1 : 1) * 5.4, yaw: Math.PI / 2 });
export const near = (p, r = 60) => p.x > HX - r && p.x < PIER.x1 + 14 && Math.abs(p.z - HZ) < r;
export const onPier = (x, z, pad = 0) => x > PIER.x0 - pad && x < PIER.x1 + pad && Math.abs(z - HZ) < PIER.w + pad;
/** 0 near a coast, 1 out on the open ocean, where a strong wind blows. */
export const open = x => smooth(HX + 230, HX + 480, x) * (1 - smooth(2500, 2730, x));
export const GALE = 2.3;

/** q: { scene, solid }. up() says whether there is a harbor in this world. */
export function harbor(q) {
  let g = null, shown = false; const solid = [];
  function build() {
    g = new THREE.Group(); const put = (n, x, z, rot = 0, y = heightAt(x, z) - 0.05, s = 1) => { const m = model(n); m.position.set(x, y, z); m.rotation.y = rot; m.scale.setScalar(s); g.add(m); return m; }, box = (x, z, rot, hx, hz) => solid.push({ x, z, rot, hx, hz, harbor: 1 });
    for (let x = PIER.x0 + 5, i = 0; x < PIER.x1; x += 10, i++) { put('pier', x, HZ, 0, PIER.y); if (i % 3 === 1 || x + 10 > PIER.x1) put('pierlamp', x + 2.5, HZ + (i % 2 ? 1 : -1) * 2.05, i % 2 ? Math.PI / 2 : -Math.PI / 2, PIER.y); }
    put('crane', HX - 25, HZ - 7, 1.2); box(HX - 25, HZ - 7, 1.2, 0.9, 0.9); put('nets', HX - 21, HZ + 9, 0.5); box(HX - 21, HZ + 9, 0.5, 2.1, 0.4); put('nets', HX - 24, HZ + 16, 0.2); box(HX - 24, HZ + 16, 0.2, 2.1, 0.4);
    put('store2', HX - 42, HZ - 15, 0.4); box(HX - 42, HZ - 15, 0.4, 3, 2.4); put('crates', HX - 31, HZ - 11, 0.3); box(HX - 31, HZ - 11, 0.3, 1.2, 1); put('wagon', HX - 38, HZ + 12, 1.9); box(HX - 38, HZ + 12, 1.9, 1.1, 2); put('pierlamp', FOOT.x + 1, HZ + 3.4); put('pierlamp', FOOT.x + 1, HZ - 3.4);
    g.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); q.scene.add(g);
  }
  return {
    /** Shows or hides it. Cheap enough to ask every frame. */
    sync(on, x) { const see = on && x > 150 && x < 1500; if (see && !g) build(); if (g) g.visible = see; if (on !== shown) { if (on && !g) build(); shown = on; for (let i = q.solid.length; i--;) if (q.solid[i].harbor) q.solid.splice(i, 1); if (on) q.solid.push(...solid); } },
    get up() { return shown; }, ground: (x, z) => shown && x > 400 && onPier(x, z) ? PIER.y : -9,
  };
}
