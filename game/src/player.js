// SKY HOPPER — the hopper: a round, spring-footed optimist. It bounces on
// its own; the player only steers. Squash on landing, stretch in flight —
// the whole character is two circles, a cap and a pair of spring shoes.
'use strict';

const Player = (() => {
  const R = 26;
  const GRAVITY = -2600;
  const BOUNCE_VY = 1180;
  const SPRING_VY = 1980;
  const BIRD_VY = 1560;
  const STEER = 3000;
  const MAX_VX = 580;

  let x = 640, y = 66, vx = 0, vy = 0;
  let face = 1;
  let squash = 0;      // 0..1, decays; drives the squash-and-stretch
  let dead = false;

  function reset() {
    x = WORLD_W / 2; y = 66; vx = 0; vy = BOUNCE_VY;
    face = 1; squash = 0; dead = false;
  }

  // Move and collide. world = the World module; returns events for game.js
  // ({bounced, spring, bird} counts) so sounds and score live there.
  function update(dt, world, steerDir) {
    const events = { bounced: false, spring: false, birdBounce: false, birdHit: false, star: 0 };
    vx += steerDir * STEER * dt;
    vx *= Math.pow(0.0016, dt); // strong horizontal damping keeps steering tight
    if (vx > MAX_VX) vx = MAX_VX;
    if (vx < -MAX_VX) vx = -MAX_VX;
    if (steerDir !== 0) face = steerDir;

    const prevFeet = y;
    vy += GRAVITY * dt;
    x += vx * dt;
    y += vy * dt;
    if (x < -R) x = WORLD_W + R - 2;       // wrap around the sky
    if (x > WORLD_W + R) x = -R + 2;
    squash = Math.max(0, squash - dt * 5);

    if (vy < 0) { // falling: platforms and birds can catch the hopper
      for (const p of world.platforms) {
        if (p.broken) continue;
        const top = p.y + World.PLAT_H;
        if (prevFeet >= top - 1 && y <= top && x + R * 0.72 > p.x && x - R * 0.72 < p.x + World.PLAT_W) {
          y = top;
          if (p.spring && Math.abs(x - (p.x + World.PLAT_W / 2)) < 26) {
            vy = SPRING_VY;
            events.spring = true;
          } else {
            vy = BOUNCE_VY;
            events.bounced = true;
          }
          squash = 1;
          if (p.type === 'crumble') { p.broken = true; events.cracked = true; }
          break;
        }
      }
      for (const b of world.birds) {
        if (!b.alive) continue;
        const dx = x - b.x, dy = y - (b.y + 16);
        if (Math.abs(dx) < 44 && dy > 0 && dy < 42) { // landed on its back
          b.alive = false;
          vy = BIRD_VY;
          squash = 1;
          events.birdBounce = true;
        }
      }
    }
    // A bird met any other way is the end of the climb.
    if (!dead) {
      for (const b of world.birds) {
        if (!b.alive || events.birdBounce) continue;
        const dx = x - b.x, dy = (y + R) - b.y;
        if (Math.abs(dx) < 40 && Math.abs(dy) < 34 && vy >= 0) {
          dead = true;
          events.birdHit = true;
        }
      }
    }
    // Stars are caught by flying through them.
    for (const s of world.stars) {
      if (s.taken) continue;
      const dx = x - s.x, dy = (y + R) - s.y;
      if (dx * dx + dy * dy < 46 * 46) { s.taken = true; events.star++; }
    }
    return events;
  }

  function draw(ctx, sy) {
    const cx = x, cy = sy - R;
    const stretch = vy > 300 ? Math.min(0.16, vy / 9000) : 0;
    const sx = 1 + squash * 0.28 - stretch * 0.5;
    const syy = 1 - squash * 0.3 + stretch;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx * 1, syy);
    // Spring shoes.
    ctx.strokeStyle = '#444c56';
    ctx.lineWidth = 3.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 10, R - 4);
      ctx.lineTo(side * 14, R + 3);
      ctx.lineTo(side * 7, R + 8);
      ctx.stroke();
      ctx.fillStyle = '#ef4756';
      ctx.fillRect(side * 13 - 9, R + 7, 19, 6);
    }
    // Body: a warm orange round.
    const g = ctx.createRadialGradient(-8, -10, 6, 0, 0, R + 4);
    g.addColorStop(0, '#ffc46b');
    g.addColorStop(1, '#f08c2e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c96a1d';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Belly.
    ctx.fillStyle = 'rgba(255,244,214,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 9, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    // Eyes look where they steer.
    const look = face * 4 + Math.max(-3, Math.min(3, vx / 120));
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(side * 9 + look, -6, 6.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#20242c';
      ctx.beginPath(); ctx.arc(side * 9 + look * 1.5, -6, 3.1, 0, Math.PI * 2); ctx.fill();
    }
    // Smile (or a worried 'o' while falling fast).
    ctx.strokeStyle = '#7a4416';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (vy < -1150) ctx.arc(0, 6, 4.6, 0, Math.PI * 2);
    else ctx.arc(0, 1, 9, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
    // Cap, worn backwards like all the best climbers.
    ctx.fillStyle = '#3f7fbf';
    ctx.beginPath(); ctx.arc(0, -R + 7, 15, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-face * 24 - (face > 0 ? 0 : 0), -R + 4, 24, 5);
    ctx.restore();
  }

  return {
    R, BOUNCE_VY,
    reset, update, draw,
    get x() { return x; }, get y() { return y; },
    get vy() { return vy; }, get vx() { return vx; },
    get dead() { return dead; },
    set y(v) { y = v; }, set vy(v) { vy = v; },
  };
})();
