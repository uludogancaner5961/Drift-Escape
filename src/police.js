import { buildCar, syncCar, disposeCar, sirenFlash } from './car.js';
import { makeCar, stepCar } from './physics.js';
import { clamp, angDiff } from './util.js';
const COUNT = [1, 2, 2, 3, 5], SPD = [38, 40, 45, 47, 50];
const ROLES = ['chase', 'intercept', 'block', 'chase', 'intercept'], MODELS = ['sedan', 'sport', 'suv', 'sedan', 'sport'];
export class Police {
  constructor(g) { this.g = g; this.cops = []; this.level = 1; this.nearest = 999; }
  clear() { for (const c of this.cops) this.kill(c); this.cops = []; this.nearest = 999; }
  kill(c) { this.g.scene.remove(c.mesh); disposeCar(c.model); }
  setLevel(l) { this.level = l; while (this.cops.length < COUNT[l - 1]) this.spawn(); }
  spawn() {
    const i = this.cops.length;
    const c = makeCar(0, 0, 0, { max: 38, acc: 18, brake: 34, drag: 6, turn: 2.6, grip: 8 }, 1.2);
    c.role = ROLES[i % 5]; c.model = buildCar(MODELS[i % 5], 0, { police: true, cone: true }); c.mesh = c.model.group;
    this.g.scene.add(c.mesh); this.cops.push(c); this.place(c);
  }
  place(c) {
    const g = this.g, p = g.player, rp = g.city.roadPoint(p.x, p.z, 75, 105, Math.random), lane = Math.random() < .5 ? 4 : -4;
    if (rp.axis === 'z') { rp.x += lane; c.h = p.z > rp.z ? Math.PI / 2 : -Math.PI / 2; } else { rp.z += lane; c.h = p.x > rp.x ? 0 : Math.PI; }
    c.x = rp.x; c.z = rp.z; c.vx = Math.cos(c.h) * 20; c.vz = Math.sin(c.h) * 20; c.stuck = 0; c.speed = 20;
  }
  update(dt) {
    const g = this.g, p = g.player, city = g.city, lvl = this.level; let near = 999;
    this.cops.forEach((c, i) => {
      const dist = Math.hypot(p.x - c.x, p.z - c.z);
      if (dist > 120 || c.stuck > 1.5) { this.place(c); return; }
      near = Math.min(near, dist);
      c.stats.max = SPD[lvl - 1] * (.95 + .05 * (i % 3)) * (dist > 60 ? 1.15 : 1);
      let role = c.role; if (role === 'block' && lvl < 4) role = 'intercept'; if (role === 'intercept' && lvl < 2) role = 'chase';
      let tx = p.x, tz = p.z;
      if (role === 'chase') { tx += p.vx * .35; tz += p.vz * .35; }
      else if (role === 'intercept') { const lead = clamp(dist / (c.speed + 8), .3, 2.2); tx += p.vx * lead; tz += p.vz * lead; }
      else { // blocker: get ahead of the player, then ram
        const fx = Math.cos(p.h), fz = Math.sin(p.h), ax = p.x + fx * 34, az = p.z + fz * 34;
        if ((c.x - p.x) * fx + (c.z - p.z) * fz > 8 && Math.hypot(ax - c.x, az - c.z) > 12) { tx = ax; tz = az; }
      }
      const diff = angDiff(Math.atan2(tz - c.z, tx - c.x), c.h), L = 7 + c.speed * .28;
      const bl = a => city.blocked(c.x + Math.cos(c.h + a) * L, c.z + Math.sin(c.h + a) * L);
      let steer = clamp(diff * 2.4, -1, 1), brake = false, drift = false;
      if (bl(0) || bl(.4) || bl(-.4)) { if (!bl(.8)) steer = 1; else if (!bl(-.8)) steer = -1; else { steer = 1; brake = true; } if (bl(0) && c.speed > 22) brake = true; }
      else { if (Math.abs(diff) > 1.2 && c.speed > 28) brake = true; if (Math.abs(diff) > .9 && c.speed > 24) drift = true; }
      stepCar(c, dt, { steer, gas: true, brake, drift, nitro: false });
      c.stuck = c.speed < 3 ? c.stuck + dt : 0;
      if (c.drifting && dist < 70 && Math.random() < .4) g.fx.smoke(c.x - Math.cos(c.h) * 1.4, c.z - Math.sin(c.h) * 1.4, c.vx, c.vz);
      sirenFlash(c.model.siren, g.time + i * .5); syncCar(c);
    });
    this.nearest = near;
  }
}
