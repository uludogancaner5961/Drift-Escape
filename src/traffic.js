import { buildCar, syncCar, disposeCar } from './car.js';
import { makeCar } from './physics.js';
const TYPES = ['sedan', 'hatch', 'suv', 'van', 'hatch', 'sedan'];
const COLS = [0x3a6ea5, 0xc9c9c9, 0x2e8b57, 0xd9b13b, 0x7a4fb3, 0xb0b4bb, 0x2b2f3a, 0x9c3b3b];
export class Traffic {
  constructor(g) { this.g = g; this.list = []; this.max = 14; this.t = 0; }
  clear() { for (const t of this.list) this.kill(t); this.list = []; }
  kill(t) { this.g.scene.remove(t.car.mesh); disposeCar(t.car.model); }
  spawn() {
    const g = this.g, p = g.player, rp = g.city.roadPoint(p.x, p.z, 85, 135, Math.random);
    const dir = Math.random() < .5 ? 1 : -1, lane = rp.axis === 'z' ? -dir * 4 : dir * 4;
    let x = rp.x, z = rp.z; if (rp.axis === 'z') x += lane; else z += lane;
    if (Math.hypot(x - p.x, z - p.z) < 50) return;
    for (const t of this.list) if (Math.hypot(t.car.x - x, t.car.z - z) < 14) return;
    const id = Math.round((rp.axis === 'z' ? rp.x : rp.z) / 32) * 2 + (dir > 0 ? 1 : 0), sp = 8 + (Math.abs(id * 7) % 5) * 1.7;
    const h = rp.axis === 'z' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
    const type = TYPES[(Math.random() * TYPES.length) | 0], m = buildCar(type, COLS[(Math.random() * COLS.length) | 0]);
    const car = makeCar(x, z, h, {}, type === 'van' ? 1.5 : 1);
    car.vx = Math.cos(h) * sp; car.vz = Math.sin(h) * sp; car.speed = sp; car.model = m; car.mesh = m.group;
    g.scene.add(car.mesh); syncCar(car);
    this.list.push({ car, sp, h, hit: false, near: false, age: 0, spin: 0 });
  }
  update(dt) {
    const g = this.g, p = g.player; this.t -= dt;
    if (this.list.length < this.max && this.t <= 0) { this.spawn(); this.t = .2; }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const t = this.list[i], c = t.car;
      if (t.hit) {
        t.age += dt; const k = Math.exp(-1.1 * dt); c.vx *= k; c.vz *= k; c.h += t.spin * dt; t.spin *= Math.exp(-.8 * dt);
        c.x += c.vx * dt; c.z += c.vz * dt;
      } else {
        c.x += Math.cos(t.h) * t.sp * dt; c.z += Math.sin(t.h) * t.sp * dt; c.vx = Math.cos(t.h) * t.sp; c.vz = Math.sin(t.h) * t.sp;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (!t.near && d < 3.8 && d > 2.3 && p.speed > 20) { t.near = true; g.nearMiss(); }
      }
      c.speed = Math.hypot(c.vx, c.vz); syncCar(c);
      if (Math.hypot(c.x - p.x, c.z - p.z) > 175 || (t.hit && t.age > 10)) { this.kill(t); this.list.splice(i, 1); }
    }
  }
}
