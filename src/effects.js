import * as THREE from 'three';
const rnd = () => Math.random() - .5;
export class Effects {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    this.pool = []; this.i = 0;
    for (let k = 0; k < 90; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp);
      this.pool.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, op: 1 });
    }
    const N = 500;
    this.skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.8, .38).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: .5, depthWrite: false }), N);
    this.skid.frustumCulled = false; this.sn = N; this.si = 0; this.d = new THREE.Object3D(); this.d.scale.set(0, 0, 0); this.d.updateMatrix();
    for (let k = 0; k < N; k++) this.skid.setMatrixAt(k, this.d.matrix);
    this.d.scale.set(1, 1, 1); scene.add(this.skid);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, color, add, op) {
    const p = this.pool[this.i++ % this.pool.length]; Object.assign(p, { life, max: life, vx, vy, vz, s0, s1, op });
    const m = p.sp.material; m.color.setHex(color); m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.sp.visible = true; p.sp.position.set(x, y, z);
  }
  smoke(x, z, vx, vz) { this.emit(x, .5, z, vx * .15 + rnd() * 2, 1.4, vz * .15 + rnd() * 2, .9, 1.2, 3.6, 0xdddddd, false, .5); }
  flame(x, y, z, bx, bz) { this.emit(x, y, z, bx * 9 + rnd(), rnd(), bz * 9 + rnd(), .22, 1, .2, 0xff8a2a, true, .9); }
  sparks(x, z, n) { for (let k = 0; k < n; k++) this.emit(x + rnd() * 2, .8, z + rnd() * 2, rnd() * 14, 3 + Math.random() * 5, rnd() * 14, .35, .5, .1, 0xffd060, true, 1); }
  mark(x, z, ang) {
    const d = this.d; d.position.set(x, .03, z); d.rotation.set(0, -ang, 0); d.updateMatrix();
    this.skid.setMatrixAt(this.si++ % this.sn, d.matrix); this.skid.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    for (const p of this.pool) {
      if (!p.sp.visible) continue; p.life -= dt;
      if (p.life <= 0) { p.sp.visible = false; continue; }
      const k = 1 - p.life / p.max, s = p.s0 + (p.s1 - p.s0) * k;
      p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
      p.sp.scale.set(s, s, 1); p.sp.material.opacity = p.op * (1 - k);
    }
  }
}
