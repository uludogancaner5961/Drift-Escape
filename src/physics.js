// Arcade car physics + collision helpers (pure math, no THREE dependency).
const R = 1.05;
export function makeCar(x, z, h, stats, mass = 1.1) {
  return { x, z, h, vx: 0, vz: 0, steer: 0, stats, mass, nitro: 100, vf: 0, vl: 0, speed: 0, drifting: false, nitroOn: false, mesh: null };
}
export function stepCar(c, dt, inp) {
  const s = c.stats;
  const nitro = !!inp.nitro && c.nitro > 0 && !inp.brake;
  const maxS = s.max * (nitro ? 1.4 : 1);
  const tgt = inp.brake ? 0 : (inp.gas || nitro ? maxS : s.max * 0.7);
  c.steer += (inp.steer - c.steer) * Math.min(1, dt * 9);
  const sp0 = Math.hypot(c.vx, c.vz);
  const k = Math.min(1, sp0 / 9) * (1 - 0.3 * Math.min(1, sp0 / s.max));
  c.h += c.steer * s.turn * k * (inp.drift ? 1.5 : 1) * dt;
  const fx = Math.cos(c.h), fz = Math.sin(c.h), rx = -fz, rz = fx;
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * rx + c.vz * rz;
  const acc = s.acc * (nitro ? 2 : 1);
  if (vf < tgt) vf = Math.min(tgt, vf + acc * dt); else vf = Math.max(tgt, vf - (inp.brake ? s.brake : s.drag) * dt);
  let grip = s.grip * (1 - 0.55 * Math.abs(c.steer) * Math.pow(Math.min(1.3, sp0 / s.max), 2));
  if (inp.drift) { grip = s.grip * 0.18; vf *= Math.exp(-0.35 * dt); }
  vl *= Math.exp(-grip * dt);
  c.vx = fx * vf + rx * vl; c.vz = fz * vf + rz * vl;
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.vf = vf; c.vl = vl; c.speed = Math.hypot(c.vx, c.vz);
  c.drifting = Math.abs(vl) > 3.2 && c.speed > 9;
  c.nitroOn = nitro;
  c.nitro = nitro ? Math.max(0, c.nitro - 30 * dt) : Math.min(100, c.nitro + (c.drifting ? 14 : 3) * dt);
}
export function circles(c) {
  const fx = Math.cos(c.h), fz = Math.sin(c.h);
  return [[c.x + fx, c.z + fz], [c.x - fx, c.z - fz]];
}
export function carVsCar(a, b) {
  const ca = circles(a), cb = circles(b);
  let best = null, bd = 1e9;
  for (const p of ca) for (const q of cb) {
    const dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz);
    if (d < 2 * R && d < bd) { bd = d; best = [dx, dz, d]; }
  }
  if (!best) return 0;
  let [dx, dz, d] = best;
  if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
  const nx = dx / d, nz = dz / d, pen = 2 * R - d, ma = a.mass, mb = b.mass, tot = ma + mb;
  a.x -= nx * pen * mb / tot; a.z -= nz * pen * mb / tot; b.x += nx * pen * ma / tot; b.z += nz * pen * ma / tot;
  const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (rv >= 0) return 0;
  const j = -1.3 * rv / (1 / ma + 1 / mb);
  a.vx -= j * nx / ma; a.vz -= j * nz / ma; b.vx += j * nx / mb; b.vz += j * nz / mb;
  return -rv;
}
export function carVsBoxes(c, boxes) {
  let imp = 0;
  for (const [px, pz] of circles(c)) for (const b of boxes) {
    const cx = Math.max(b.x0, Math.min(px, b.x1)), cz = Math.max(b.z0, Math.min(pz, b.z1));
    const dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    let nx, nz, pen;
    if (d < 1e-4) {
      const l = px - b.x0, r = b.x1 - px, t = pz - b.z0, bt = b.z1 - pz, m = Math.min(l, r, t, bt);
      nx = m === l ? -1 : m === r ? 1 : 0; nz = m === t ? -1 : m === bt ? 1 : 0; pen = R + m;
    } else { nx = dx / d; nz = dz / d; pen = R - d; }
    c.x += nx * pen; c.z += nz * pen;
    const vn = c.vx * nx + c.vz * nz;
    if (vn < 0) { c.vx -= 1.35 * vn * nx; c.vz -= 1.35 * vn * nz; c.vx *= 0.98; c.vz *= 0.98; imp = Math.max(imp, -vn); }
  }
  return imp;
}
