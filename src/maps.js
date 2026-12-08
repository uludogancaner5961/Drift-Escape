import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, hash } from './util.js';

export const S = 64;           // cell size (block + half road each side)
const R = 2;                   // streaming radius in cells
const PAL = [0xb8c4d6, 0xd9cbb5, 0x9fb0c4, 0xc7c7cf, 0xa9b8a5, 0xd6b8b0];
const BB = [0xff5a1f, 0xe63946, 0x19c3ff, 0xffffff];
let sh = null;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function init() {
  const ground = canvasTex(512, 512, g => {
    g.fillStyle = '#2b2e36'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#8c9099'; g.fillRect(64, 64, 384, 384);
    g.strokeStyle = '#c4c8cf'; g.lineWidth = 3; g.strokeRect(65.5, 65.5, 381, 381);
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(58, 70, 2, 372); g.fillRect(452, 70, 2, 372); g.fillRect(70, 58, 372, 2); g.fillRect(70, 452, 372, 2);
    g.fillStyle = '#f2f2f2';
    for (let y = 76; y < 436; y += 40) { g.fillRect(0, y, 3, 22); g.fillRect(509, y, 3, 22); g.fillRect(y, 0, 22, 3); g.fillRect(y, 509, 22, 3); }
  });
  const win = canvasTex(128, 128, g => {
    g.fillStyle = '#e8ebf0'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x * 3 + y * 5) % 7 === 0 ? '#ffd27a' : '#34445c'; g.fillRect(x * 32 + 6, y * 32 + 8, 20, 16); }
  }, true);
  const stripe = canvasTex(64, 64, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ff6a00';
    for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 16, 64); g.lineTo(i + 80, 0); g.lineTo(i + 64, 0); g.fill(); }
  }, true);
  const ni = g => g.index ? g.toNonIndexed() : g;
  const bx = (w, h, d, x, y, z) => ni(new THREE.BoxGeometry(w, h, d)).translate(x, y, z);
  // lamp posts at two diagonal corners
  const lampPole = mergeGeometries([[-22.8, -22.8], [22.8, 22.8]].map(([x, z]) => bx(.3, 7, .3, x, 3.5, z)));
  const lampHead = mergeGeometries([[-22.8, -22.8], [22.8, 22.8]].map(([x, z]) => bx(1.8, .3, .5, x, 7.1, z)));
  // row of blocky trees along z (rotated/moved per cell)
  const zs = [-14, 0, 14];
  const trunk = mergeGeometries(zs.map(z => bx(.5, 2, .5, 0, 1, z)));
  const leaves = mergeGeometries(zs.flatMap(z => [bx(2.6, 2.2, 2.6, 0, 3.1, z), bx(1.6, 1.4, 1.6, 0, 4.9, z)]));
  sh = {
    planeGeo: new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2),
    groundMat: new THREE.MeshLambertMaterial({ map: ground }),
    bMats: PAL.map(c => new THREE.MeshLambertMaterial({ color: c, map: win })),
    roofMat: new THREE.MeshLambertMaterial({ color: 0x6d727c }),
    lamps: new THREE.Mesh(mergeGeometries([lampPole, lampHead], true), [new THREE.MeshLambertMaterial({ color: 0x555a63 }), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })]),
    treeGeo: mergeGeometries([trunk, leaves], true),
    treeMat: [new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), new THREE.MeshLambertMaterial({ color: 0x3f9a4a })],
    barGeo: new THREE.BoxGeometry(1.2, 1.1, 5), barMat: new THREE.MeshLambertMaterial({ map: stripe }),
    bbMats: BB.map(c => new THREE.MeshBasicMaterial({ color: c })),
  };
}

export class City {
  constructor(scene) { if (!sh) init(); this.scene = scene; this.cells = new Map(); this.key = ''; }
  update(px, pz) {
    const ci = Math.round(px / S), cj = Math.round(pz / S), k = ci + ',' + cj;
    if (k === this.key) return; this.key = k;
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) if (!this.cells.has(i + ',' + j)) this.cells.set(i + ',' + j, this.build(i, j));
    for (const [key, c] of this.cells) {
      const [i, j] = key.split(',').map(Number);
      if (Math.abs(i - ci) > R || Math.abs(j - cj) > R) { this.scene.remove(c.group); c.geos.forEach(g => g.dispose()); this.cells.delete(key); }
    }
  }
  build(ci, cj) {
    const r = rng(hash(ci + 1000, cj + 1000)), g = new THREE.Group(), boxes = [], geos = [], ox = ci * S, oz = cj * S;
    g.position.set(ox, 0, oz);
    const gm = new THREE.Mesh(sh.planeGeo, sh.groundMat); gm.receiveShadow = true; g.add(gm);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (r() < .12) continue; // plaza
      const w = 13 + r() * 6.5, d = 13 + r() * 6.5;
      const cx = sx * (1.2 + w / 2 + r() * (20.3 - w)), cz = sz * (1.2 + d / 2 + r() * (20.3 - d));
      const h = 12 + r() * r() * 55 + (r() < .15 ? 22 : 0);
      const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const f = (i / 4) | 0; let su = w / 8, sv = d / 8;
        if (f < 2) { su = d / 8; sv = h / 8; } else if (f >= 4) { su = w / 8; sv = h / 8; }
        uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
      }
      const m = sh.bMats[(r() * PAL.length) | 0], mesh = new THREE.Mesh(geo, [m, m, sh.roofMat, sh.roofMat, m, m]);
      mesh.position.set(cx, h / 2, cz); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); geos.push(geo);
      boxes.push({ x0: ox + cx - w / 2, x1: ox + cx + w / 2, z0: oz + cz - d / 2, z1: oz + cz + d / 2 });
      if (h > 25 && r() < .35) {
        const bg = new THREE.BoxGeometry(Math.min(w * .7, 12), 3.5, .5), bb = new THREE.Mesh(bg, sh.bbMats[(r() * 4) | 0]);
        bb.position.set(cx, h + 1.75, cz); if (r() < .5) bb.rotation.y = Math.PI / 2; g.add(bb); geos.push(bg);
      }
    }
    const lp = sh.lamps.clone(); g.add(lp);
    if (r() < .85) { // tree row on one edge
      const e = (r() * 4) | 0, t = new THREE.Mesh(sh.treeGeo, sh.treeMat); t.castShadow = true;
      const side = e % 2 ? 1 : -1;
      if (e < 2) { t.position.set(side * 23.2, 0, 0); for (const z of [-14, 0, 14]) boxes.push({ x0: ox + side * 23.2 - .6, x1: ox + side * 23.2 + .6, z0: oz + z - .6, z1: oz + z + .6 }); }
      else { t.rotation.y = Math.PI / 2; t.position.set(0, 0, side * 23.2); for (const z of [-14, 0, 14]) boxes.push({ x0: ox + z - .6, x1: ox + z + .6, z0: oz + side * 23.2 - .6, z1: oz + side * 23.2 + .6 }); }
      g.add(t);
    }
    // road works: barriers on the road centre line (east & south roads only -> no duplicates)
    if (r() < .3) { const z = (r() - .5) * 28, b = new THREE.Mesh(sh.barGeo, sh.barMat); b.position.set(32, .55, z); b.castShadow = true; g.add(b); boxes.push({ x0: ox + 31.4, x1: ox + 32.6, z0: oz + z - 2.5, z1: oz + z + 2.5 }); }
    if (r() < .25) { const x = (r() - .5) * 28, b = new THREE.Mesh(sh.barGeo, sh.barMat); b.rotation.y = Math.PI / 2; b.position.set(x, .55, 32); b.castShadow = true; g.add(b); boxes.push({ x0: ox + x - 2.5, x1: ox + x + 2.5, z0: oz + 31.4, z1: oz + 32.6 }); }
    this.scene.add(g);
    return { group: g, boxes, geos };
  }
  boxesNear(x, z) {
    const ci = Math.round(x / S), cj = Math.round(z / S), out = [];
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const c = this.cells.get(i + ',' + j); if (c) for (const b of c.boxes) out.push(b); }
    return out;
  }
  blocked(x, z) { for (const b of this.boxesNear(x, z)) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return true; return false; }
  roadPoint(px, pz, d0, d1, rand) {
    const a = rand() * 6.283, d = d0 + rand() * (d1 - d0), axisZ = rand() < .5;
    let x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
    if (axisZ) x = (Math.round(x / S - .5) + .5) * S; else z = (Math.round(z / S - .5) + .5) * S;
    return { axis: axisZ ? 'z' : 'x', x, z };
  }
}
