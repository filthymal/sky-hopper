// SKY HOPPER — synthesized audio: every sound is a WebAudio oscillator or a
// shaped noise burst, no audio files. A tiny cheerful arpeggio loop plays
// under the game; the bounce blip rises in pitch the higher the hopper
// climbs without falling, which makes altitude audible.
'use strict';

const AudioSys = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, when) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, (dur * ctx.sampleRate) | 0);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 1200;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  // Cheerful pentatonic arpeggio; two bars up, one bar answering.
  const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const PATTERN = [0, 2, 4, 7, 4, 2, 5, 4, 0, 2, 4, 7, 6, 4, 2, 1];
  function musicTick() {
    if (!ctx || muted) return;
    const idx = PATTERN[musicStep % PATTERN.length];
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = SCALE[idx];
    gain.gain.setValueAtTime(0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(t0);
    osc.stop(t0 + 0.24);
    if (musicStep % 4 === 0) { // soft bass on the beat
      const b = ctx.createOscillator();
      const bg = ctx.createGain();
      b.type = 'sine';
      b.frequency.value = 130.81;
      bg.gain.setValueAtTime(0.35, t0);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      b.connect(bg);
      bg.connect(musicGain);
      b.start(t0);
      b.stop(t0 + 0.32);
    }
    musicStep++;
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    startMusic() {
      if (!ensure()) return;
      if (musicTimer) return;
      musicStep = 0;
      musicTimer = setInterval(musicTick, 190);
    },
    stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
    bounce(streak) { tone(300 + Math.min(500, streak * 26), 0.12, 'sine', 0.22, 620 + Math.min(500, streak * 26)); },
    spring() { tone(240, 0.28, 'square', 0.14, 980); },
    star() { tone(1046, 0.1, 'sine', 0.2); tone(1568, 0.16, 'sine', 0.16, null, 0.07); },
    crack() { noise(0.14, 0.25, 700); },
    birdBounce() { tone(500, 0.14, 'square', 0.16, 900); noise(0.08, 0.1, 2000); },
    death() { tone(420, 0.7, 'sawtooth', 0.16, 60); noise(0.4, 0.12, 500); },
    click() { tone(660, 0.06, 'sine', 0.15); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
  };
})();
