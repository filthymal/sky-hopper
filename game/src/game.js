// SKY HOPPER — game orchestration: states (menu / play / over), the camera
// that only ever climbs, altitude scoring, HUD, and the ?shot= tableaux the
// screenshots are taken from. The hopper bounces on its own; falling below
// the camera or meeting a storm bird sideways ends the run.
'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = WORLD_W, H = WORLD_H;
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 7);

  let state = 'menu';           // 'menu' | 'play' | 'over'
  let camY = 0;                 // altitude (px) of the bottom of the screen
  let maxY = 0;                 // highest feet altitude reached
  let starCount = 0;
  let score = 0;
  let best = Number(localStorage.getItem('skyhopper-best') || 0);
  let bounceStreak = 0;
  let time = 0;
  let paused = false;
  let overAt = 0;
  let particles = [];

  const toScreenY = (worldY) => H - (worldY - camY);

  function reset() {
    World.reset(seed);
    Player.reset();
    camY = 0;
    maxY = 0;
    starCount = 0;
    score = 0;
    bounceStreak = 0;
    particles = [];
  }

  function burst(x, y, n, color, spread) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (spread || 130) * (0.3 + Math.random() * 0.7);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 60, life: 0.55, t: 0, color, r: 2 + Math.random() * 3.4 });
    }
  }

  function startGame() {
    reset();
    state = 'play';
    AudioSys.startMusic();
  }

  function gameOver() {
    state = 'over';
    overAt = time;
    score = Math.floor(maxY / 10) + starCount * 25;
    if (score > best) {
      best = score;
      localStorage.setItem('skyhopper-best', String(best));
    }
    AudioSys.death();
    AudioSys.stopMusic();
  }

  function update(dt) {
    time += dt;
    if (Input.keyHit('m')) AudioSys.toggleMute();
    if (state === 'play' && Input.keyHit('p')) paused = !paused;
    if (paused) return;

    if (state === 'menu') {
      World.update(dt, camY + 400);
      if (Input.consumePress()) { AudioSys.click(); startGame(); }
      return;
    }
    if (state === 'over') {
      if (time - overAt > 0.6 && Input.consumePress()) { AudioSys.click(); state = 'menu'; }
      return;
    }

    // play
    const steer = Input.steer(Player.x);
    const ev = Player.update(dt, World, steer);
    if (ev.bounced) { bounceStreak++; AudioSys.bounce(bounceStreak); burst(Player.x, Player.y + 4, 5, 'rgba(255,255,255,0.9)', 90); }
    if (ev.spring) { bounceStreak += 2; AudioSys.spring(); burst(Player.x, Player.y + 4, 12, '#ffd93b', 170); }
    if (ev.cracked) AudioSys.crack();
    if (ev.birdBounce) { bounceStreak += 3; AudioSys.birdBounce(); burst(Player.x, Player.y + 30, 14, '#b9a8e0', 200); }
    if (ev.star > 0) { starCount += ev.star; AudioSys.star(); burst(Player.x, Player.y + 40, 10, '#ffd93b', 150); }
    if (Player.y > maxY) maxY = Player.y;
    if (Player.vy < -200) bounceStreak = Math.max(0, bounceStreak - 1);

    // The camera climbs to keep the hopper in the upper-middle, never down.
    const target = Player.y - H * 0.42;
    if (target > camY) camY = target;
    World.update(dt, camY + H);

    for (const p of particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 300 * dt;
    }
    particles = particles.filter((p) => p.t < p.life);

    if (ev.birdHit || Player.y < camY - 90) gameOver();
  }

  // ---- drawing ----

  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight || 700} ${size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, r) {
    ctx.fillStyle = 'rgba(16,20,34,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawWorld() {
    World.drawSky(ctx, camY, time);
    // The ground, only near the start.
    if (camY < 60) {
      const gy = toScreenY(0);
      ctx.fillStyle = '#69a84f';
      ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = '#7fbf62';
      ctx.fillRect(0, gy, W, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 9; i++) { // little flowers
        const fx = 90 + i * 140;
        ctx.fillRect(fx, gy + 22 + (i % 3) * 9, 4, 4);
      }
    }
    for (const p of World.platforms) {
      const sy = toScreenY(p.y + World.PLAT_H);
      if (sy < -60 || sy > H + 60) continue;
      World.drawPlatform(ctx, p, sy);
    }
    for (const s of World.stars) {
      const sy = toScreenY(s.y);
      if (sy < -40 || sy > H + 40) continue;
      World.drawStar(ctx, s, sy, time);
    }
    for (const b of World.birds) {
      const sy = toScreenY(b.y);
      if (sy < -60 || sy > H + 60) continue;
      World.drawBird(ctx, b, sy);
    }
    for (const p of particles) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, toScreenY(p.y), p.r * a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD() {
    panel(18, 16, 300, 62, 14);
    text(`${Math.floor(maxY / 10)} m`, 44, 40, 30, '#ffffff', 'left', 800);
    text(`★ ${starCount}`, 44, 66, 19, '#ffd93b', 'left', 700);
    text(`SCORE ${Math.floor(maxY / 10) + starCount * 25}`, 238, 66, 19, '#bfe3ff', 'left', 700);
    panel(W - 218, 16, 200, 62, 14);
    text(`BEST ${best}`, W - 118, 48, 24, '#ffffff', 'center', 800);
    if (AudioSys.isMuted()) text('MUTED', W - 60, 100, 16, 'rgba(255,255,255,0.75)');
    if (paused) {
      panel(W / 2 - 170, H / 2 - 60, 340, 120, 20);
      text('PAUSED', W / 2, H / 2 - 14, 40, '#ffffff');
      text('P — resume', W / 2, H / 2 + 30, 20, '#bfe3ff');
    }
  }

  function drawMenu() {
    drawWorld();
    // The hopper idles on its starting cloud, bouncing gently.
    const bobY = 66 + Math.abs(Math.sin(time * 2.6)) * 26;
    Player.vy = 0; // no flight stretch while posing on the menu
    Player.draw(ctx, toScreenY(bobY));
    panel(W / 2 - 350, 92, 700, 208, 26);
    text('SKY HOPPER', W / 2, 158, 74, '#ffd93b', 'center', 800);
    text('bounce to the stratosphere', W / 2, 216, 27, '#ffffff');
    text('Springs launch you · clouds crumble · bounce ON storm birds', W / 2, 262, 19, '#bfe3ff');
    panel(W / 2 - 250, 348, 500, 118, 20);
    text('STEER  ← →  or  A / D  or hold the mouse', W / 2, 384, 22, '#ffffff');
    text('The hopper bounces by itself — just don\'t fall', W / 2, 416, 20, '#ffd93b');
    text('CLICK or press any key to climb', W / 2, 442, 18, '#bfe3ff');
    if (best > 0) text(`BEST ${best}`, W / 2, 540, 26, '#ffffff', 'center', 800);
  }

  function drawOver() {
    drawWorld();
    panel(W / 2 - 300, 168, 600, 330, 26);
    text('THE SKY KEEPS THE REST', W / 2, 226, 40, '#ffffff', 'center', 800);
    text(`${Math.floor(maxY / 10)} m climbed · ★ ${starCount}`, W / 2, 292, 28, '#bfe3ff');
    text(`SCORE ${score}`, W / 2, 352, 54, '#ffd93b', 'center', 800);
    text(score >= best && score > 0 ? 'NEW BEST!' : `BEST ${best}`, W / 2, 408, 24, '#ffffff');
    text('click or press a key for the menu', W / 2, 458, 19, '#bfe3ff');
  }

  function draw() {
    if (state === 'menu') return drawMenu();
    if (state === 'over') return drawOver();
    drawWorld();
    Player.draw(ctx, toScreenY(Player.y));
    drawHUD();
  }

  // ---- screenshot tableaux (?shot=start|play|end) ----
  function tableau(kind) {
    reset();
    if (kind === 'start') { state = 'menu'; return; }
    if (kind === 'play') {
      state = 'play';
      // Rebuild a rich sunset scene: climb the generator to ~950 m.
      camY = 8800;
      World.update(0.016, camY + H);
      maxY = 9650;
      starCount = 7;
      best = 1250;
      Player.y = camY + 330;
      Player.vy = 640;
      return;
    }
    if (kind === 'end') {
      state = 'play';
      camY = 12400;
      World.update(0.016, camY + H);
      maxY = 13180;
      starCount = 12;
      score = Math.floor(maxY / 10) + starCount * 25;
      if (score > best) best = score;
      state = 'over';
      return;
    }
    state = 'menu';
  }

  // ---- boot ----
  Input.attach(canvas);
  reset();
  if (shot) {
    tableau(shot);
    // Settle physics a touch so movers/springs sit mid-pose, then freeze.
    for (let i = 0; i < 24; i++) World.update(1 / 60, camY + H);
    draw();
    return;
  }
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 1 / 30) dt = 1 / 30;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
