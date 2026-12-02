// SKY HOPPER — the world: platform generation, stars, storm birds and the
// altitude-graded sky. World coordinates: y is altitude in pixels and grows
// UP; the camera (game.js) maps world to screen. Generation is driven by a
// seeded RNG so ?seed= makes a run — and a screenshot — reproducible.
'use strict';

const WORLD_W = 1280;
const WORLD_H = 720;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const World = (() => {
  const PLAT_W = 116;
  const PLAT_H = 22;
  let rng = mulberry32(1);
  let platforms = [];   // {x, y, type: 'normal'|'mover'|'crumble', phase, baseX, spring, broken, vy}
  let stars = [];       // {x, y, taken, tw}
  let birds = [];       // {x, y, vx, flap, alive}
  let nextY = 0;        // altitude of the next platform to generate
  let clouds = [];      // decorative parallax puffs {x, y, s, drift}

  function gapFor(altitudePx) {
    // Platforms spread as the hopper climbs: 92px apart at the ground,
    // easing to 148px in the stratosphere — always inside one full bounce.
    const m = altitudePx / 10;
    return Math.min(148, 92 + m * 0.028);
  }

  function spawnPlatform(y, forceType) {
    const m = y / 10;
    const x = 30 + rng() * (WORLD_W - PLAT_W - 60);
    let type = forceType || 'normal';
    if (!forceType) {
      const r = rng();
      if (m > 120 && r < 0.16) type = 'crumble';
      else if (m > 60 && r < 0.42) type = 'mover';
    }
    const p = {
      x, y, type,
      baseX: x,
      phase: rng() * Math.PI * 2,
      speed: 0.7 + rng() * 0.9,
      range: 60 + rng() * 110,
      spring: type !== 'crumble' && rng() < 0.13,
      broken: false,
      vy: 0,
    };
    platforms.push(p);
    if (rng() < 0.3) stars.push({ x: x + PLAT_W / 2, y: y + 62, taken: false, tw: rng() * Math.PI * 2 });
    if (m > 260 && rng() < 0.16) {
      const fromLeft = rng() < 0.5;
      birds.push({ x: fromLeft ? -70 : WORLD_W + 70, y: y + 130 + rng() * 160, vx: (fromLeft ? 1 : -1) * (130 + rng() * 90), flap: rng() * 6, alive: true });
    }
    return p;
  }

  function reset(seed) {
    rng = mulberry32(seed);
    platforms = [];
    stars = [];
    birds = [];
    clouds = [];
    for (let i = 0; i < 26; i++) {
      clouds.push({ x: rng() * WORLD_W, y: rng() * 9000, s: 0.5 + rng() * 1.3, drift: 4 + rng() * 10 });
    }
    // A friendly staircase of normal platforms off the ground.
    platforms.push({ x: WORLD_W / 2 - PLAT_W / 2, y: 40, type: 'normal', baseX: WORLD_W / 2 - PLAT_W / 2, phase: 0, speed: 0, range: 0, spring: false, broken: false, vy: 0 });
    nextY = 40;
    while (nextY < 1600) {
      nextY += gapFor(nextY) * (0.85 + rng() * 0.3);
      spawnPlatform(nextY, nextY < 500 ? 'normal' : undefined);
    }
  }

  function update(dt, camTop) {
    // Generate ahead of the camera; drop what fell far below.
    while (nextY < camTop + WORLD_H + 500) {
      nextY += gapFor(nextY) * (0.85 + rng() * 0.3);
      spawnPlatform(nextY);
    }
    const floor = camTop - 500;
    platforms = platforms.filter((p) => p.y > floor);
    stars = stars.filter((s) => s.y > floor && !s.taken);
    birds = birds.filter((b) => b.alive && b.y > floor && b.x > -160 && b.x < WORLD_W + 160);
    for (const p of platforms) {
      if (p.type === 'mover') {
        p.phase += dt * p.speed;
        p.x = p.baseX + Math.sin(p.phase) * p.range;
      } else if (p.broken) {
        p.vy -= 2400 * dt;
        p.y += p.vy * dt;
      }
    }
    for (const b of birds) {
      b.x += b.vx * dt;
      b.flap += dt * 14;
    }
  }

  // ---- drawing ----

  function skyStops(m) {
    // [dawn, day, sunset, dusk, space] keyframes by altitude in metres.
    const keys = [
      { at: 0, top: '#ffd9a0', mid: '#ffeec9', bot: '#fff6e0' },
      { at: 300, top: '#5db9ec', mid: '#9fd8f7', bot: '#dff4ff' },
      { at: 800, top: '#ff9e5e', mid: '#ffc46b', bot: '#ffe3a3' },
      { at: 1400, top: '#3b4370', mid: '#7a5f9e', bot: '#e88ca0' },
      { at: 2200, top: '#070b24', mid: '#131c42', bot: '#2a2a55' },
    ];
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (m >= keys[i].at && m <= keys[i + 1].at) { a = keys[i]; b = keys[i + 1]; break; }
    }
    const t = a === b ? 0 : Math.min(1, Math.max(0, (m - a.at) / (b.at - a.at)));
    const mix = (c1, c2) => {
      const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
      const A = p(c1), B = p(c2);
      return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
    };
    return { top: mix(a.top, b.top), mid: mix(a.mid, b.mid), bot: mix(a.bot, b.bot), night: Math.min(1, Math.max(0, (m - 1500) / 700)) };
  }

  function drawSky(ctx, camY, time) {
    const m = camY / 10 + 36;
    const stops = skyStops(m);
    const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    g.addColorStop(0, stops.top);
    g.addColorStop(0.55, stops.mid);
    g.addColorStop(1, stops.bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    if (stops.night > 0) { // stars fade in with the dark
      ctx.fillStyle = `rgba(255,255,255,${0.85 * stops.night})`;
      for (let i = 0; i < 70; i++) {
        const sx = ((i * 173.3) % WORLD_W);
        const sy = ((i * 97.7 + camY * 0.12) % WORLD_H);
        const tw = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7);
        ctx.globalAlpha = stops.night * (0.3 + 0.7 * tw);
        ctx.fillRect(sx, (sy + WORLD_H) % WORLD_H, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
      // The moon, high and patient.
      const moonY = 110 + ((camY * 0.05) % 60);
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath(); ctx.arc(1130, moonY, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath(); ctx.arc(1115, moonY - 10, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(1145, moonY + 14, 6, 0, Math.PI * 2); ctx.fill();
    }
    // Parallax cloud puffs drift far below the action's plane.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const c of clouds) {
      const sy = WORLD_H - ((c.y - camY * 0.55) % (WORLD_H + 240)) + 120;
      const sx = (c.x + time * c.drift) % (WORLD_W + 260) - 130;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 74 * c.s, 22 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 44 * c.s, sy + 5, 48 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatform(ctx, p, sy) {
    // sy is the screen line of the platform's TOP surface (where feet land);
    // the puff body hangs below it.
    const x = p.x, y = sy - 4;
    ctx.save();
    if (p.type === 'crumble') ctx.fillStyle = '#c98d5e';
    else if (p.type === 'mover') ctx.fillStyle = '#7ecb54';
    else ctx.fillStyle = '#8be06a';
    // Cloud-puff body: three overlapping ellipses on a rounded base.
    ctx.beginPath();
    ctx.ellipse(x + PLAT_W / 2, y + PLAT_H / 2 + 3, PLAT_W / 2, PLAT_H / 2 + 2, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 26, y + 9, 24, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x + PLAT_W - 28, y + 8, 27, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(x + PLAT_W / 2, y + 6, PLAT_W / 2 - 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.type === 'crumble') { // cracks
      ctx.strokeStyle = 'rgba(90,50,20,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 30, y + 4); ctx.lineTo(x + 44, y + 13); ctx.lineTo(x + 38, y + 20);
      ctx.moveTo(x + 78, y + 3); ctx.lineTo(x + 70, y + 12); ctx.lineTo(x + 82, y + 19);
      ctx.stroke();
    }
    if (p.spring) { // a red spring sits mid-platform
      const sx = x + PLAT_W / 2;
      ctx.strokeStyle = '#444c56';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const px = sx + (i % 2 === 0 ? -9 : 9);
        const py = y - 2 - i * 4;
        if (i === 0) ctx.moveTo(sx - 9, y - 2); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = '#ef4756';
      ctx.fillRect(sx - 15, y - 22, 30, 6);
    }
    ctx.restore();
  }

  function drawStar(ctx, s, sy, time) {
    const cx = s.x, cy = sy - 10;
    const r = 13 + Math.sin(time * 3 + s.tw) * 1.6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(time * 1.4 + s.tw) * 0.25);
    ctx.fillStyle = '#ffd93b';
    ctx.strokeStyle = '#e8a812';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawBird(ctx, b, sy) {
    const x = b.x, y = sy - 26;
    const dir = b.vx > 0 ? 1 : -1;
    const flap = Math.sin(b.flap) * 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#5a4a72'; // storm-purple body
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d5a8a'; // wing
    ctx.beginPath(); ctx.ellipse(-4, -8 - flap * 0.4, 24, 9, -0.5 - flap * 0.02, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347'; // beak
    ctx.beginPath(); ctx.moveTo(26, -2); ctx.lineTo(42, 2); ctx.lineTo(26, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(14, -5, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath(); ctx.arc(16, -5, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  return {
    PLAT_W, PLAT_H,
    reset, update, drawSky, drawPlatform, drawStar, drawBird,
    get platforms() { return platforms; },
    get stars() { return stars; },
    get birds() { return birds; },
  };
})();
