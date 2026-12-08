import { Game } from './game.js';
import { initInput } from './input.js';
const err = document.getElementById('err');
try {
  const game = new Game(document.getElementById('c'));
  initInput(() => game.togglePause());
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => game.action(b.dataset.act)));
  window.__game = game;
} catch (e) {
  console.error(e); err.textContent = 'Oyun başlatılamadı: WebGL desteklenmiyor veya bir hata oluştu. (' + e.message + ')'; err.classList.remove('hidden');
}
