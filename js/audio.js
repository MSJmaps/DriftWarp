// Old-school sound effects, made on the fly (no sound files needed).
(function (N) {
  let ctx = null, master = null, noiseBuf = null, thrustGain = null, humGain = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = window.SETTINGS.sound.volume;
    master.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // A rumbling engine sound that plays while you thrust.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    src.connect(f);
    f.connect(thrustGain);
    thrustGain.connect(master);
    src.start();

    // A low hum while the force field is up.
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 95;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    hum.connect(humGain);
    humGain.connect(master);
    hum.start();
  }

  function tone(freq, endFreq, dur, type, vol, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, cutoff) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true; // the buffer is one second long; longer sounds (a roar, a blast) loop it
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(60, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  N.audio = {
    unlock,
    get ctx() { return ctx; },        // for the music (music.js)
    get master() { return master; },
    get noiseBuf() { return noiseBuf; },
    shootWeapon: (w, enemy) => {
      const sd = w && w.sound;
      if (!sd) { N.audio.shoot(w ? w.proj : 'bolt', enemy); return; }
      const v = enemy ? 0.05 : 0.11, f = enemy ? 0.7 : 1;
      tone(sd.f0 * f, sd.f0 * sd.slide * f, sd.dur, sd.wave, v);
      if (sd.noise) noise(sd.dur * 1.2, v * 1.5, sd.f0 * 3);
    },
    shoot: (proj, enemy) => {
      const v = enemy ? 0.06 : 0.12, f = enemy ? 0.6 : 1;
      if (proj === 'slug') tone(320 * f, 90, 0.14, 'square', v * 1.3);
      else if (proj === 'mine') tone(200 * f, 120, 0.1, 'triangle', v * 1.5);
      else tone(900 * f, 240, 0.08, 'square', v);
    },
    // A mine going off: a sharp crack and a heavy thud, so you know it did damage.
    mineBlast: () => { noise(0.55, 0.9, 1400); tone(170, 35, 0.45, 'sawtooth', 0.3); tone(60, 30, 0.5, 'sine', 0.35); },
    // A mine wakes up and comes for something: a quick rising double chirp (louder when it's coming for you).
    mineLock: (you) => { tone(500, 1400, 0.12, 'square', you ? 0.12 : 0.05); tone(500, 1400, 0.12, 'square', you ? 0.12 : 0.05, 0.14); },
    // Drones: out (a rising flutter), home (falling), and a gun drone's little shot.
    dronesOut: () => { tone(300, 900, 0.12, 'square', 0.08); tone(400, 1200, 0.12, 'square', 0.06, 0.06); },
    dronesIn: () => { tone(900, 300, 0.12, 'square', 0.08); tone(1200, 400, 0.12, 'square', 0.06, 0.06); },
    droneShot: () => tone(1100, 500, 0.05, 'square', 0.04),
    // A tractor beam takes hold (a low rising hum), and the clunk of docking.
    tractor: () => { tone(80, 220, 0.8, 'sine', 0.15); tone(160, 440, 0.8, 'triangle', 0.05); },
    docked: () => { noise(0.12, 0.4, 400); tone(140, 90, 0.15, 'square', 0.12); },
    // Long-range sensors: a slow sweep and a ping.
    scan: () => { tone(200, 1600, 0.5, 'sine', 0.08); tone(1600, 1600, 0.12, 'square', 0.07, 0.55); },
    // An extra ship: a bright rising arpeggio.
    extraShip: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.12, 'square', 0.12, i * 0.09)); },
    // Money in your account: bloop, bloop.
    credits: () => { tone(520, 780, 0.07, 'square', 0.12); tone(780, 1170, 0.11, 'square', 0.12, 0.09); },
    boom: (size) => noise([0.9, 0.6, 0.35][size] || 0.4, 0.55, [500, 800, 1300][size] || 900),
    pickup: () => {
      tone(520, 520, 0.07, 'triangle', 0.25);
      tone(780, 780, 0.12, 'triangle', 0.25, 0.07);
    },
    hit: () => {
      noise(0.35, 0.8, 260);
      tone(130, 40, 0.35, 'sawtooth', 0.25);
    },
    empty: () => tone(170, 160, 0.06, 'square', 0.1),
    countdown: (urgent) => tone(urgent ? 990 : 660, urgent ? 990 : 660, urgent ? 0.18 : 0.12, 'square', 0.12), // one beep a second
    warn: () => {
      tone(440, 440, 0.12, 'square', 0.1);
      tone(330, 330, 0.16, 'square', 0.1, 0.16);
    },
    death: () => {
      noise(2.2, 1.0, 900);
      tone(200, 30, 2.0, 'sawtooth', 0.3);
    },
    warpSpool: (dur) => tone(60, 500, dur, 'sine', 0.3),
    warpJump: () => {
      tone(90, 2400, 0.7, 'sawtooth', 0.18);
      noise(1.2, 0.6, 3000);
    },
    shieldToggle: (on) => (on ? tone(300, 900, 0.25, 'sine', 0.2) : tone(700, 200, 0.2, 'sine', 0.15)),
    shieldHit: () => tone(1200, 600, 0.08, 'sine', 0.12),
    stationCharge: (dur) => tone(120, 900, dur, 'sawtooth', 0.08),
    stationLance: () => { noise(0.5, 0.7, 4000); tone(1800, 200, 0.4, 'square', 0.2); },
    stationBeam: (dur) => { tone(220, 180, dur, 'sawtooth', 0.15); noise(dur, 0.3, 2500); },
    bite: (big) => (big ? (noise(0.5, 0.8, 300), tone(90, 40, 0.5, 'sawtooth', 0.3)) : noise(0.08, 0.25, 1500)),
    zap: () => { tone(1400, 300, 0.15, 'square', 0.12); noise(0.15, 0.3, 5000); },
    missileLaunch: (big) => { noise(big ? 0.6 : 0.35, big ? 0.35 : 0.2, big ? 900 : 1800); tone(big ? 180 : 320, big ? 90 : 160, big ? 0.6 : 0.3, 'sawtooth', 0.08); },
    // A big missile: a deep crack, a roar that swells, then everything pulled back in to a point.
    nuke: (huge) => {
      const d = huge ? 2.6 : 1.8;
      noise(d, huge ? 0.9 : 0.7, 300);
      tone(70, 25, d, 'sawtooth', huge ? 0.4 : 0.3);
      tone(40, 20, d * 0.8, 'sine', 0.4);
      tone(200, 2400, d * 0.35, 'sine', 0.12, d * 0.55); // the implosion: a rising whine
    },
    novaOn: () => { tone(200, 1600, 0.5, 'sawtooth', 0.12); tone(400, 2400, 0.6, 'sine', 0.15, 0.05); noise(0.6, 0.3, 6000); },
    rumble: (dur) => { noise(dur, 0.35, 200); tone(48, 30, dur, 'sine', 0.3); tone(70, 40, dur, 'triangle', 0.08, dur * 0.5); },
    roar: () => { tone(70, 35, 2.0, 'sawtooth', 0.35); tone(110, 50, 2.0, 'square', 0.12); noise(2.0, 0.4, 400); },
    eerie: (level) => { const b = 110 * (1 + level * 0.12); tone(b, b * 0.98, 2.5, 'sine', 0.15); tone(b * 1.41, b * 1.43, 2.5, 'sine', 0.1, 0.3); tone(b * 2.1, b * 2.0, 2.0, 'triangle', 0.05, 0.6); },
    stationPulsar: () => { tone(140, 60, 0.3, 'square', 0.25); tone(90, 50, 0.3, 'sine', 0.3, 0.05); },
    upgradeChime: () => {
      tone(660, 660, 0.12, 'triangle', 0.22);
      tone(880, 880, 0.12, 'triangle', 0.22, 0.1);
      tone(1320, 1320, 0.25, 'triangle', 0.22, 0.2);
    },
    setShieldHum: (on) => {
      if (ctx && humGain) humGain.gain.setTargetAtTime(on ? 0.12 : 0, ctx.currentTime, 0.08);
    },
    setThrust: (on) => {
      if (ctx && thrustGain) thrustGain.gain.setTargetAtTime(on ? 0.35 : 0, ctx.currentTime, 0.05);
    },
  };
})(window.NWH);
