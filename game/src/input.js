// SKY HOPPER — input: the hopper steers, it never jumps on command.
// Keyboard arrows / A,D steer; the mouse steers toward its x; a held touch
// steers toward the touch x. Any key / tap also confirms menus. P pauses,
// M mutes.
'use strict';

const Input = (() => {
  const keys = new Set();
  let pointerX = null;   // canvas-space x the pointer wants, or null
  let pressed = false;   // one-shot "confirm" flag, consumed by the game

  function attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) pressed = true;
      keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      AudioSys.unlock();
    });
    window.addEventListener('keyup', (e) => {
      keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    const toCanvasX = (clientX) => {
      const r = canvas.getBoundingClientRect();
      return ((clientX - r.left) / r.width) * canvas.width;
    };
    canvas.addEventListener('mousemove', (e) => { pointerX = toCanvasX(e.clientX); });
    canvas.addEventListener('mousedown', (e) => { pressed = true; pointerX = toCanvasX(e.clientX); AudioSys.unlock(); });
    canvas.addEventListener('touchstart', (e) => {
      pressed = true;
      pointerX = toCanvasX(e.touches[0].clientX);
      AudioSys.unlock();
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      pointerX = toCanvasX(e.touches[0].clientX);
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { pointerX = null; });
  }

  return {
    attach,
    // -1 (left), 0, +1 (right) from keys; the pointer overrides when set.
    steer(playerX) {
      if (pointerX !== null) {
        const d = pointerX - playerX;
        if (Math.abs(d) < 14) return 0;
        return d > 0 ? 1 : -1;
      }
      let s = 0;
      if (keys.has('ArrowLeft') || keys.has('a')) s -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) s += 1;
      return s;
    },
    consumePress() { const p = pressed; pressed = false; return p; },
    keyHit(k) { const hit = keys.has(k); if (hit) keys.delete(k); return hit; },
  };
})();
