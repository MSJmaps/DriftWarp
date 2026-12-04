// The theme: an original 8-bit tune, made on the fly like the sound effects (no music files).
// Pulse-wave arpeggios and lead, a triangle bass, noise drums, all through a long spacey echo.
// A minor, i - VI - iv - V (Am, F, Dm, E), 96 beats a minute, 16 bars (about 40 seconds) then it loops:
//   bars 1-4   intro: the arpeggio bubbling over the bass
//   bars 5-12  the melody comes in, with a soft beat
//   bars 13-16 a floaty breakdown: just the arpeggio, higher, and long bass notes
(function (N) {
  const S = () => window.SETTINGS;
  const BPM = 96, STEP = 60 / BPM / 4; // one 16th note, in seconds
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // The chords, one per bar, as MIDI notes (A3 = 57).
  const CHORDS = [
    [57, 60, 64], // Am
    [53, 57, 60], // F
    [50, 53, 57], // Dm
    [52, 56, 59], // E
  ];
  // The melody: [note, length in 8ths] per bar; null is a rest. Two times round the chords (8 bars).
  const MELODY = [
    [[76, 2], [81, 2], [83, 1], [84, 1], [83, 2]],     // Am
    [[81, 3], [79, 1], [77, 2], [76, 2]],              // F
    [[74, 2], [77, 2], [81, 2], [86, 2]],              // Dm
    [[83, 4], [80, 2], [76, 2]],                       // E
    [[76, 2], [81, 2], [84, 2], [88, 2]],              // Am
    [[86, 2], [84, 2], [81, 2], [77, 2]],              // F
    [[77, 2], [81, 2], [79, 1], [77, 1], [76, 2]],     // Dm
    [[76, 6], [null, 2]],                              // E
  ];

  let bus = null, pulse25 = null, pulse12 = null, timer = null, nextTime = 0, step = 0, on = false, fade = null;

  // Old sound chips had narrow pulse waves; build two (25% and 12.5%) for that thin, buzzy sound.
  function pulseWave(ctx, duty) {
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ctx.createPeriodicWave(re, im);
  }

  function setup(ctx) {
    if (bus) return;
    bus = ctx.createGain();
    bus.gain.value = 0;
    // The echo that makes it feel far away: a long delay feeding back on itself, getting duller each time.
    const delay = ctx.createDelay(1.5), fb = ctx.createGain(), tone = ctx.createBiquadFilter(), wet = ctx.createGain();
    delay.delayTime.value = STEP * 3; // a dotted eighth
    fb.gain.value = 0.42;
    tone.type = 'lowpass'; tone.frequency.value = 2200;
    wet.gain.value = 0.45;
    bus.connect(N.audio.master);
    bus.connect(delay); delay.connect(tone); tone.connect(fb); fb.connect(delay); tone.connect(wet); wet.connect(N.audio.master);
    pulse25 = pulseWave(ctx, 0.25);
    pulse12 = pulseWave(ctx, 0.125);
  }

  function note(ctx, t, freq, dur, wave, vol, glideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (wave === 'p25') o.setPeriodicWave(pulse25); else if (wave === 'p12') o.setPeriodicWave(pulse12); else o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.04));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function drum(ctx, t, kind) {
    if (kind === 'kick') { note(ctx, t, 150, 0.12, 'triangle', 0.5, 45); return; }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = N.audio.noiseBuf;
    f.type = kind === 'hat' ? 'highpass' : 'bandpass';
    f.frequency.value = kind === 'hat' ? 7000 : 1800;
    const dur = kind === 'hat' ? 0.04 : 0.14, vol = kind === 'hat' ? 0.06 : 0.16;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // Everything that starts on one 16th-note step of the 16-bar loop.
  function play(ctx, t, s) {
    const bar = Math.floor(s / 16) % 16, inBar = s % 16, chord = CHORDS[bar % 4];
    const intro = bar < 4, main = bar >= 4 && bar < 12, outro = bar >= 12;
    // Arpeggio: up and down the chord across two octaves, every 16th.
    const arp = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5][inBar];
    const n = chord[arp % 3] + 12 * (Math.floor(arp / 3) + (outro ? 2 : 1));
    note(ctx, t, midi(n), STEP * 0.9, 'p12', main ? 0.035 : 0.05);
    // Bass: root on the beat, an octave jump on the off-beats (long notes in the breakdown).
    if (outro) { if (inBar === 0) note(ctx, t, midi(chord[0] - 12), STEP * 15, 'triangle', 0.22); }
    else if (inBar % 4 === 0) note(ctx, t, midi(chord[0] - 12), STEP * 1.8, 'triangle', 0.24);
    else if (inBar % 4 === 2) note(ctx, t, midi(chord[0]), STEP * 1.5, 'triangle', 0.16);
    // Drums: in the main section only (a light hat in the intro).
    if (main) {
      if (inBar === 0 || inBar === 8 || inBar === 10) drum(ctx, t, 'kick');
      if (inBar === 4 || inBar === 12) drum(ctx, t, 'snare');
      if (inBar % 2 === 1) drum(ctx, t, 'hat');
    } else if (intro && bar >= 2 && inBar % 4 === 2) drum(ctx, t, 'hat');
    // Melody: in the main section, on the 8th-note grid.
    if (main && inBar % 2 === 0) {
      const line = MELODY[bar - 4];
      let at = 0;
      for (const [m, len] of line) {
        if (at === inBar / 2 && m) note(ctx, t, midi(m), STEP * 2 * len * 0.95, 'p25', 0.07);
        at += len;
      }
    }
  }

  function tick() {
    const ctx = N.audio.ctx;
    if (!ctx || !on) return;
    while (nextTime < ctx.currentTime + 0.25) { // schedule a little ahead, so it never stutters
      play(ctx, nextTime, step);
      nextTime += STEP;
      step = (step + 1) % (16 * 16);
    }
  }

  // The player's own on/off choice (O on the title and death screens), remembered between games.
  const KEY = 'drift-warp-music';
  let enabled = true;
  try { if (localStorage.getItem(KEY) === 'off') enabled = false; } catch (e) { /* ignore */ }

  N.music = {
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
      if (!enabled) this.stop(0.3); // and the game starts it again on its own when it's back on
    },
    // Start (or keep playing) the theme. Needs sound to be unlocked (a click or key press first).
    start() {
      const ctx = N.audio.ctx, vol = S().sound.music;
      if (!ctx || on || !enabled || !(vol > 0)) return;
      setup(ctx);
      on = true;
      if (fade) { clearTimeout(fade); fade = null; }
      step = 0;
      nextTime = ctx.currentTime + 0.1;
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(vol, ctx.currentTime + 1.5);
      timer = setInterval(tick, 60);
      tick();
    },
    // Fade it out (when you launch).
    stop(fadeSeconds = 1.2) {
      const ctx = N.audio.ctx;
      if (!on || !ctx) return;
      on = false;
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0, ctx.currentTime + fadeSeconds);
      clearInterval(timer); timer = null;
    },
    get playing() { return on; },
  };
})(window.NWH);
