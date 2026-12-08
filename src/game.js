import * as THREE from 'three';
import { City } from './maps.js';
import { Effects } from './effects.js';
import { Traffic } from './traffic.js';
import { Police } from './police.js';
import { buildCar, syncCar } from './car.js';
import { makeCar, stepCar, carVsCar, carVsBoxes } from './physics.js';
import { Economy } from './economy.js';
import { input } from './input.js';
import { ui } from './ui.js';
import * as audio from './audio.js';
import { clamp, lerp, angDiff } from './util.js';

const LV = [0, 30, 60, 100, 140], ESC = 180, SKY = 0x8fb6e0;
const levelAt = t => LV.filter(x => t >= x).length;
const reward = (r, esc) => Math.floor(r.dist / 10) + Math.floor(r.drift / 40) + Math.floor(r.t * 2) + r.near * 25 + (esc ? 500 : 0);
const spawnState = p => Object.assign(p, { x: 28, z: 0, h: Math.PI / 2, vx: 0, vz: 14, vf: 14, vl: 0, steer: 0, nitro: 100, hp: 100, speed: 14, drifting: false, nitroOn: false });

export class Game {
  constructor(canvas) {
    this.econ = new Economy();
    this.set = Object.assign({ quality: ui.isTouch ? 'low' : 'high', sound: true }, this.econ.d.settings);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(SKY); this.scene.fog = new THREE.Fog(SKY, 70, 165);
    this.camera = new THREE.PerspectiveCamera(55, 1, .5, 400);
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x4a4d55, 1.3));
    const sun = this.sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 10; sc.far = 300;
    sun.shadow.bias = -.0006; sun.shadow.normalBias = .4; this.scene.add(sun, sun.target);
    this.city = new City(this.scene); this.fx = new Effects(this.scene);
    this.traffic = new Traffic(this); this.police = new Police(this);
    const p = this.player = spawnState(makeCar(0, 0, 0, { max: 46, acc: 21, brake: 42, drag: 7, turn: 2.5, grip: 8.5 }, 1.1));
    p.model = buildCar('sport', 0xff5a1f, { cone: true }); p.mesh = p.model.group; this.scene.add(p.mesh); syncCar(p);
    this.city.update(p.x, p.z);
    this.time = 0; this.orb = 0; this.shake = 0; this.camH = p.h; this.fxT = 0; this.state = 'menu';
    this.clock = new THREE.Clock(); this.applySettings();
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.togglePause(); });
    ui.show('menu'); ui.menuStats(this.econ.d);
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  applySettings() {
    const hi = this.set.quality === 'high';
    this.sun.castShadow = hi; this.renderer.setPixelRatio(hi ? Math.min(devicePixelRatio, 2) : 1);
    this.renderer.setSize(innerWidth, innerHeight, false);
    audio.setSound(this.set.sound); ui.labels(this.set.quality, this.set.sound);
    this.econ.d.settings = this.set; this.econ.save();
  }
  resize() { this.renderer.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  action(a) {
    audio.initAudio(); audio.sfx('click');
    switch (a) {
      case 'play': case 'retry': case 'restart': this.startRun(); break;
      case 'resume': case 'pause': this.togglePause(); break;
      case 'menu': this.toMenu(); break;
      case 'settings': ui.panel('settings'); break;
      case 'back': ui.panel('main'); break;
      case 'quality': this.set.quality = this.set.quality === 'high' ? 'low' : 'high'; this.applySettings(); break;
      case 'sound': this.set.sound = !this.set.sound; this.applySettings(); break;
    }
  }
  toMenu() {
    this.traffic.clear(); this.police.clear(); spawnState(this.player); syncCar(this.player);
    this.state = 'menu'; audio.stop(); ui.panel('main'); ui.show('menu'); ui.menuStats(this.econ.d);
  }
  startRun() {
    this.traffic.clear(); this.police.clear(); const p = spawnState(this.player);
    this.run = { t: 0, dist: 0, drift: 0, near: 0, driftT: 0, grace: 0, pending: 0, level: 0 };
    this.camH = p.h; this.shake = 0; this.state = 'playing'; ui.show('hud');
    this.camera.position.set(p.x - 13, 20, p.z - 13);
  }
  togglePause() {
    if (this.state === 'playing') { this.state = 'paused'; audio.stop(); ui.show('pause'); }
    else if (this.state === 'paused') { this.state = 'playing'; ui.show('hud'); }
  }
  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(.05, this.clock.getDelta()); this.time += dt;
    try { this.update(dt); } catch (e) { console.error(e); }
    this.renderer.render(this.scene, this.camera);
  }
  update(dt) {
    const p = this.player;
    if (this.state === 'playing') this.play(dt);
    else if (this.state !== 'paused') {
      this.orb += dt * .35; const c = this.camera;
      c.position.set(p.x + Math.cos(this.orb) * 9, 4.5, p.z + Math.sin(this.orb) * 9); c.lookAt(p.x, .8, p.z);
      c.fov = lerp(c.fov, 45, .1); c.updateProjectionMatrix(); this.fx.update(dt);
    }
    this.sun.position.set(p.x + 60, 100, p.z + 40); this.sun.target.position.set(p.x, 0, p.z);
  }
  mult() { return 1 + Math.min(7, Math.floor(this.run.driftT / 1.5)); }
  bank() { const r = this.run, v = Math.floor(r.pending); if (v > 0) { r.drift += v; ui.toast('DRIFT +' + v, 'good'); } r.driftT = 0; r.pending = 0; r.grace = 0; }
  breakCombo() { const r = this.run; if (r.pending > 0) ui.toast('COMBO KIRILDI', 'bad'); r.pending = 0; r.driftT = 0; r.grace = 0; }
  nearMiss() { const r = this.run; r.near++; this.player.nitro = Math.min(100, this.player.nitro + 8); ui.toast('YAKIN GEÇİŞ +25', 'good'); }
  dmg(a) { if (this.state !== 'playing') return; this.player.hp -= a; ui.hit(); if (this.player.hp <= 0) this.finish(false); }
  play(dt) {
    const p = this.player, r = this.run; r.t += dt;
    const lv = levelAt(r.t); if (lv !== r.level) { r.level = lv; this.police.setLevel(lv); if (lv > 1) ui.toast('TAKİP SEVİYESİ ' + lv, 'warn'); }
    stepCar(p, dt, { steer: input.right - input.left, gas: input.gas, brake: input.brake, drift: input.drift, nitro: input.nitro });
    r.dist += p.speed * dt;
    if (p.drifting) { r.driftT += dt; r.grace = .6; r.pending += (Math.abs(p.vl) - 2) * p.speed * .35 * dt * this.mult(); }
    else if (r.driftT > 0) { r.grace -= dt; if (r.grace <= 0) this.bank(); }
    this.traffic.update(dt); this.police.update(dt); this.collide();
    if (this.state !== 'playing') return;
    this.playerFx(dt); syncCar(p); this.city.update(p.x, p.z); this.fx.update(dt); this.cam(dt);
    audio.update(this.time, { speed: p.speed, max: p.stats.max, drift: p.drifting, nitro: p.nitroOn, siren: this.police.nearest });
    ui.drift(r.driftT > 0 ? 'DRIFT x' + this.mult() + '   ' + Math.floor(r.pending) : null);
    ui.update({ spd: p.speed * 3.6, lvl: Math.max(1, r.level), left: ESC - r.t, score: Math.floor(r.dist + r.drift + r.near * 50), cash: reward(r, false), dist: r.dist, nitro: p.nitro, hp: p.hp, fx: clamp((p.speed - 40) / 25, 0, 1) * .8, siren: this.police.nearest < 45 });
    if (r.t >= ESC) this.finish(true);
  }
  playerFx(dt) {
    const p = this.player, fx = this.fx; this.fxT -= dt; if (this.fxT > 0) return; this.fxT = .045;
    const fxv = Math.cos(p.h), fzv = Math.sin(p.h), rx = -fzv, rz = fxv;
    if (p.drifting) for (const s of [-1, 1]) {
      const x = p.x - fxv * 1.4 + rx * .85 * s, z = p.z - fzv * 1.4 + rz * .85 * s;
      fx.mark(x, z, Math.atan2(p.vz, p.vx)); fx.smoke(x, z, p.vx, p.vz);
    }
    if (p.nitroOn) for (const s of [-1, 1]) fx.flame(p.x - fxv * 2.35 + rx * .45 * s, .55, p.z - fzv * 2.35 + rz * .45 * s, -fxv, -fzv);
  }
  collide() {
    const p = this.player, city = this.city, cops = this.police.cops, tr = this.traffic.list;
    const near = (a, b) => { const dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < 22; };
    const hurt = (x, z, imp) => { if (imp < 4) return false; this.fx.sparks(x, z, Math.min(10, imp | 0)); this.shake = Math.max(this.shake, Math.min(1, imp / 16)); audio.sfx('crash', Math.min(1, imp / 14)); return true; };
    const wreck = t => { t.hit = true; t.spin = (Math.random() - .5) * 6; };
    let imp = carVsBoxes(p, city.boxesNear(p.x, p.z));
    if (hurt(p.x, p.z, imp)) { this.dmg(imp); if (imp > 6) this.breakCombo(); }
    for (const c of cops) carVsBoxes(c, city.boxesNear(c.x, c.z));
    for (const t of tr) {
      const c = t.car; if (t.hit) carVsBoxes(c, city.boxesNear(c.x, c.z));
      if (near(p, c)) { const i = carVsCar(p, c); if (i > 0) { wreck(t); if (hurt(p.x, p.z, i)) { this.dmg(i * .45); if (i > 6) this.breakCombo(); } } }
    }
    for (let a = 0; a < cops.length; a++) {
      const c = cops[a];
      if (near(p, c)) { const i = carVsCar(p, c); if (hurt(p.x, p.z, i)) { this.dmg(i * .9 + 2); this.breakCombo(); } }
      for (const t of tr) if (near(c, t.car) && carVsCar(c, t.car) > 0) wreck(t);
      for (let b = a + 1; b < cops.length; b++) if (near(c, cops[b])) carVsCar(c, cops[b]);
    }
  }
  cam(dt) {
    const p = this.player, c = this.camera, sf = clamp(p.speed / 46, 0, 1.3);
    this.camH += angDiff(p.h, this.camH) * Math.min(1, dt * 2.4);
    const back = 13 + sf * 4, up = 20 + sf * 4, tx = p.x + p.vx * .22, tz = p.z + p.vz * .22, k = 1 - Math.exp(-dt * 7);
    c.position.x = lerp(c.position.x, tx - Math.cos(this.camH) * back, k); c.position.y = lerp(c.position.y, up, k); c.position.z = lerp(c.position.z, tz - Math.sin(this.camH) * back, k);
    this.shake = Math.max(0, this.shake - dt * 2.5); const s = this.shake * .8;
    c.position.x += (Math.random() - .5) * s; c.position.y += (Math.random() - .5) * s;
    c.lookAt(tx + Math.cos(this.camH) * 3, 0, tz + Math.sin(this.camH) * 3);
    c.fov = lerp(c.fov, 52 + sf * 9 + (p.nitroOn ? 7 : 0), 1 - Math.exp(-dt * 4)); c.updateProjectionMatrix();
  }
  finish(esc) {
    if (this.state !== 'playing') return; const r = this.run, d = this.econ.d;
    if (esc) this.bank();
    const score = Math.floor(r.dist + r.drift + r.near * 50), earn = reward(r, esc), newBest = score > d.best;
    d.best = Math.max(d.best, score); d.bestTime = Math.max(d.bestTime, r.t); d.money += earn; this.econ.save();
    this.state = 'over'; this.orb = Math.atan2(this.camera.position.z - this.player.z, this.camera.position.x - this.player.x); audio.stop(); ui.drift(null);
    ui.result({ esc, t: r.t, dist: r.dist, drift: r.drift, near: r.near, score, earn, newBest });
  }
}
