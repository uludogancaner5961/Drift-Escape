export const input = { left: 0, right: 0, gas: 0, brake: 0, drift: 0, nitro: 0 };
const MAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro' };
export function initInput(onEsc) {
  addEventListener('keydown', e => {
    if (e.code === 'Escape') { if (!e.repeat) onEsc(); return; }
    const k = MAP[e.code]; if (k) { input[k] = 1; e.preventDefault(); }
  });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) { input[k] = 0; e.preventDefault(); } });
  addEventListener('blur', () => { for (const k in input) input[k] = 0; document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on')); });
  document.querySelectorAll('#touch [data-k]').forEach(b => {
    const k = b.dataset.k;
    const on = e => { e.preventDefault(); input[k] = 1; b.classList.add('on'); };
    const off = e => { e.preventDefault(); input[k] = 0; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, off));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
}
