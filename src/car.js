import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Side-profile car shapes (extruded across width) -> realistic proportions, not cubes.
const T = {
  sedan: { L: 4.4, W: 1.9, bh: .95, cf: .95, cft: .35, crt: -.85, crb: -1.3, ct: 1.5 },
  hatch: { L: 3.9, W: 1.8, bh: .95, cf: .8, cft: .3, crt: -1.2, crb: -1.5, ct: 1.55 },
  sport: { L: 4.5, W: 1.95, bh: .8, cf: .8, cft: 0, crt: -.7, crb: -1.2, ct: 1.3 },
  suv: { L: 4.7, W: 2, bh: 1.15, cf: 1, cft: .7, crt: -1.7, crb: -1.9, ct: 1.8 },
  van: { L: 5.2, W: 2.1, bh: 1.2, cf: 1.9, cft: 1.7, crt: -2.3, crb: -2.4, ct: 2.4 },
};
const glass = new THREE.MeshPhongMaterial({ color: 0x16222f, shininess: 120, specular: 0x6688aa });
const tire = new THREE.MeshLambertMaterial({ color: 0x121212 });
const rim = new THREE.MeshPhongMaterial({ color: 0xcfd3da, shininess: 80 });
const head = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
const tail = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
const panelW = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
const bodyMats = {};
const bodyMat = c => bodyMats[c] || (bodyMats[c] = new THREE.MeshPhongMaterial({ color: c, shininess: 70, specular: 0x444444 }));
function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let blobM, coneM, glowTex;
const blobMat = () => blobM || (blobM = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']]), transparent: true, opacity: .6, depthWrite: false }));
const coneMat = () => coneM || (coneM = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,240,200,.6)'], [1, 'rgba(255,240,200,0)']]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
const ni = g => g.index ? g.toNonIndexed() : g;
const geoCache = {};
function geos(t) {
  if (geoCache[t]) return geoCache[t];
  const p = T[t], h = p.L / 2;
  const ext = (pts, w) => {
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); return g;
  };
  const box = (w, hh, d, x, y, z) => ni(new THREE.BoxGeometry(w, hh, d)).translate(x, y, z);
  const cyl = (r, w, x, y, z) => ni(new THREE.CylinderGeometry(r, r, w, 14)).rotateX(Math.PI / 2).translate(x, y, z);
  const wp = [[.31, 1], [.31, -1], [-.31, 1], [-.31, -1]].map(([fx, sz]) => [p.L * fx, .38, sz * (p.W / 2 - .12)]);
  const g = {
    body: mergeGeometries([ext([[-h, .3], [h, .3], [h, p.bh - .25], [p.cf, p.bh], [p.crb, p.bh], [-h, p.bh - .1]], p.W), box(p.cft - p.crt, .07, p.W - .2, (p.cft + p.crt) / 2, p.ct + .035, 0)]),
    cabin: ext([[p.cf, p.bh], [p.cft, p.ct], [p.crt, p.ct], [p.crb, p.bh]], p.W - .2),
    wheels: mergeGeometries([mergeGeometries(wp.map(([x, y, z]) => cyl(.38, .32, x, y, z))), mergeGeometries(wp.map(([x, y, z]) => cyl(.22, .34, x, y, z)))], true),
    heads: mergeGeometries([-1, 1].map(s => box(.1, .2, .42, h, p.bh - .38, s * (p.W / 2 - .35)))),
    tails: mergeGeometries([-1, 1].map(s => box(.1, .2, .42, -h, p.bh - .3, s * (p.W / 2 - .35)))),
    blob: new THREE.PlaneGeometry(p.L * 1.25, p.W * 1.3).rotateX(-Math.PI / 2).translate(0, .04, 0),
    cone: new THREE.PlaneGeometry(18, 9).rotateX(-Math.PI / 2).translate(h + 7, .07, 0),
    panel: new THREE.BoxGeometry(p.L * .42, .45, p.W + .05).translate(-.1, .58, 0),
  };
  return geoCache[t] = g;
}
const barGeo = new THREE.BoxGeometry(.4, .2, .55);
function glowSprite(color) {
  glowTex = glowTex || radial([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(3.4, 3.4, 1); return s;
}
export function buildCar(type, color, { police = false, cone = false } = {}) {
  const p = T[type], g = geos(type), grp = new THREE.Group(); grp.rotation.order = 'YXZ';
  const add = (geo, mat, cast = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; grp.add(m); return m; };
  add(g.body, police ? bodyMat(0x15181e) : bodyMat(color), true); add(g.cabin, glass, true);
  add(g.wheels, [tire, rim]); add(g.heads, head); add(g.tails, tail); add(g.blob, blobMat());
  if (cone) add(g.cone, coneMat());
  let siren = null;
  if (police) {
    add(g.panel, panelW);
    const rm = new THREE.MeshBasicMaterial({ color: 0xff2020 }), bm = new THREE.MeshBasicMaterial({ color: 0x2a6bff });
    const rx = (p.cft + p.crt) / 2, ry = p.ct + .18;
    add(barGeo, rm).position.set(rx, ry, -.45); add(barGeo, bm).position.set(rx, ry, .45);
    const sr = glowSprite(0xff2020), sb = glowSprite(0x2a6bff);
    sr.position.set(rx, ry + .3, -.45); sb.position.set(rx, ry + .3, .45); grp.add(sr, sb);
    siren = { rm, bm, sr, sb };
  }
  return { group: grp, siren, type };
}
export function sirenFlash(s, t) {
  if (!s) return; const on = ((t * 7) | 0) % 2 === 0;
  s.rm.color.setHex(on ? 0xff2020 : 0x2a0606); s.bm.color.setHex(on ? 0x061030 : 0x2a6bff);
  s.sr.visible = on; s.sb.visible = !on;
}
export function syncCar(c) {
  const m = c.mesh; m.position.set(c.x, 0, c.z); m.rotation.y = -c.h;
  m.rotation.x = -(c.steer || 0) * Math.min(1, c.speed / 40) * .07;
}
export function disposeCar(model) {
  const s = model && model.siren; if (!s) return;
  s.rm.dispose(); s.bm.dispose(); s.sr.material.dispose(); s.sb.material.dispose();
}
