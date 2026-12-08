const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches;
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const cache = {};
const set = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
export const ui = {
  isTouch, mmss,
  show(name) {
    $('menu').classList.toggle('hidden', name !== 'menu');
    $('pause').classList.toggle('hidden', name !== 'pause');
    $('result').classList.toggle('hidden', name !== 'result');
    $('hud').classList.toggle('hidden', name !== 'hud' && name !== 'pause');
    $('touch').classList.toggle('hidden', !(isTouch && name === 'hud'));
    if (name !== 'hud' && name !== 'pause') { $('sirenfx').classList.remove('on'); $('speedfx').style.opacity = 0; }
  },
  panel(p) { $('mainPanel').classList.toggle('hidden', p !== 'main'); $('settingsPanel').classList.toggle('hidden', p !== 'settings'); },
  labels(q, s) { document.querySelectorAll('.qLabel').forEach(e => e.textContent = q === 'high' ? 'YÜKSEK' : 'DÜŞÜK'); document.querySelectorAll('.sLabel').forEach(e => e.textContent = s ? 'AÇIK' : 'KAPALI'); },
  menuStats(d) { set('mMoney', '$' + d.money); set('mBest', d.best); set('mTime', mmss(d.bestTime)); },
  update(d) {
    set('spd', Math.round(d.spd)); set('lvl', 'TAKİP ' + d.lvl); set('left', mmss(d.left));
    set('score', d.score); set('cash', '$' + d.cash); set('dist', Math.round(d.dist) + ' m');
    $('nitroBar').style.width = d.nitro + '%'; $('hpBar').style.width = Math.max(0, d.hp) + '%';
    document.querySelectorAll('#pips i').forEach((e, i) => e.classList.toggle('on', i < d.lvl));
    $('speedfx').style.opacity = d.fx.toFixed(2);
    $('sirenfx').classList.toggle('on', d.siren);
  },
  drift(t) { const e = $('driftPop'); e.classList.toggle('hidden', !t); if (t) e.textContent = t; },
  toast(t, cls = '') { const e = document.createElement('div'); e.className = 'toast ' + cls; e.textContent = t; $('toasts').appendChild(e); if ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), 1700); },
  hit() { const e = $('hitfx'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
  result(d) {
    $('rTitle').textContent = d.esc ? 'KAÇTIN!' : 'YAKALANDIN';
    $('rSub').textContent = d.esc ? 'Polisleri atlattın. +500 kaçış bonusu eklendi.' : 'Aracın hasar aldı ve polisler seni sıkıştırdı.';
    $('rTime').textContent = mmss(d.t); $('rDist').textContent = Math.round(d.dist) + ' m'; $('rDrift').textContent = d.drift;
    $('rNear').textContent = d.near; $('rScore').textContent = d.score + (d.newBest ? '  (YENİ REKOR)' : ''); $('rEarn').textContent = '+$' + d.earn;
    this.show('result');
  },
};
