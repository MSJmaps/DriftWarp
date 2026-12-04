// Alien voices: old-school computer babble, made on the fly (no sound files).
// Every faction gets its own voice from its seed (how deep, how fast, which "vowels", how buzzy or metallic, a few
// words it likes to say), so within a run you learn who's arriving by ear. HOW they say it tells you their mood:
// hostile is low, clipped and falling; friendly is warm and rising; neutral is flat. They talk when they arrive,
// when you shoot them, when they shoot at you, and now and then while they're around.
// Monsters get noises the same way, one sound per species: angry when hunting you, scared when running, idle otherwise.
(function (N) {
  const S = () => window.SETTINGS.voices;
  const A = () => N.audio;
  const VOWELS = [[800, 1200], [500, 1800], [300, 2300], [500, 900], [320, 800], [660, 1700], [490, 1350], [400, 2000]];
  const WAVES = ['sawtooth', 'square', 'sawtooth', 'triangle', 'square'];
  let active = []; // end times of the voices playing now
  let bus = null;

  function out() {
    const ctx = A().ctx;
    if (!ctx || !A().master) return null;
    if (!bus) { bus = ctx.createGain(); bus.connect(A().master); }
    bus.gain.value = S().volume;
    return bus;
  }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------------- a faction's voice ----------------
  const shipVoices = new Map();
  function shipVoice(f) {
    const key = f.hullSeed || hashStr(f.name || 'x');
    if (shipVoices.has(key)) return shipVoices.get(key);
    const rng = N.makeRng((key ^ 0x5eed) >>> 0);
    const v = {
      f0: 70 * Math.pow(2, rng.range(0, 2.2)),        // 70 to ~320 Hz
      wave: WAVES[rng.int(0, WAVES.length - 1)],
      shift: rng.range(0.75, 1.4),                     // vowel colour
      vowels: [], syl: rng.range(0.06, 0.13),          // how fast it talks
      ring: rng.chance(0.35) ? rng.range(25, 95) : 0,  // metallic, robotic
      vib: rng.range(4, 9), vibDepth: rng.chance(0.5) ? rng.range(0.01, 0.06) : 0,
      cons: [rng.range(1500, 6000), rng.range(1500, 6000)], consChance: rng.range(0.15, 0.7), consLen: rng.range(0.008, 0.05),
      words: [],
    };
    const nv = rng.int(3, 4), pool = VOWELS.map((_, i) => i);
    for (let i = 0; i < nv; i++) v.vowels.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
    for (let w = 0; w < 4; w++) { // a few phrases it likes to say
      const n = rng.int(2, 6), word = [];
      for (let i = 0; i < n; i++) word.push({ v: rng.int(0, v.vowels.length - 1), p: rng.int(-4, 5), c: rng.chance(v.consChance) ? rng.int(0, 1) : -1, len: rng.range(0.7, 1.5), gap: rng.chance(0.2) });
      v.words.push(word);
    }
    shipVoices.set(key, v);
    return v;
  }

  // How each mood changes the delivery.
  const MOODS = {
    hostile: { pitch: 0.82, speed: 0.85, slope: -6, vol: 1.15, rough: true },
    neutral: { pitch: 1, speed: 1, slope: 0, vol: 0.9 },
    friendly: { pitch: 1.15, speed: 1.12, slope: 6, vol: 0.9, vib: 2 },
    hurt: { pitch: 1.45, speed: 0.7, slope: -9, vol: 1.2, short: 2, rough: true },
    attack: { pitch: 0.75, speed: 0.75, slope: -3, vol: 1.25, short: 3, rough: true },
  };

  function speak(v, mood, pan, vol) {
    const ctx = A().ctx, dest = out();
    if (!ctx || !dest) return 0;
    const M = MOODS[mood] || MOODS.neutral;
    let word = v.words[Math.floor(Math.random() * v.words.length)];
    if (M.short) word = word.slice(0, M.short);
    const t0 = ctx.currentTime + 0.02, f0 = v.f0 * M.pitch;
    const osc = ctx.createOscillator(); osc.type = v.wave;
    let src = osc;
    const extra = [];
    if (v.ring) { // ring modulation: a metallic, robotic edge
      const rm = ctx.createGain(); rm.gain.value = 0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = v.ring; lfo.connect(rm.gain);
      osc.connect(rm); src = rm; extra.push(lfo);
    }
    if (v.vibDepth || M.vib) { // wobble
      const lfo = ctx.createOscillator(), d = ctx.createGain();
      lfo.frequency.value = v.vib; d.gain.value = f0 * (v.vibDepth + (M.vib ? 0.02 : 0));
      lfo.connect(d); d.connect(osc.frequency); extra.push(lfo);
    }
    let shaped = src;
    if (M.rough) { // a little grit when they're angry or hurt
      const ws = ctx.createWaveShaper(), curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); }
      ws.curve = curve; src.connect(ws); shaped = ws;
    }
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
    f1.type = f2.type = 'bandpass'; f1.Q.value = 7; f2.Q.value = 9;
    const env = ctx.createGain(); env.gain.value = 0;
    shaped.connect(f1); shaped.connect(f2); f1.connect(env); f2.connect(env);
    const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 700; // a little body under the vowels
    const loG = ctx.createGain(); loG.gain.value = 0.18; shaped.connect(lo); lo.connect(loG); loG.connect(env);
    const pn = ctx.createStereoPanner(); pn.pan.value = pan;
    env.connect(pn); pn.connect(dest);
    const amp = 0.55 * vol * M.vol;
    let t = t0;
    word.forEach((s, i) => {
      const dur = v.syl * s.len * M.speed, k = word.length > 1 ? i / (word.length - 1) : 0;
      const semis = s.p + M.slope * k, f = f0 * Math.pow(2, semis / 12);
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * (M.slope >= 0 ? 1.04 : 0.96), t + dur);
      const vw = VOWELS[v.vowels[s.v]];
      f1.frequency.setValueAtTime(vw[0] * v.shift, t); f2.frequency.setValueAtTime(vw[1] * v.shift, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(amp, t + Math.min(0.015, dur * 0.3));
      env.gain.setValueAtTime(amp, t + dur * 0.7);
      env.gain.linearRampToValueAtTime(amp * 0.15, t + dur);
      if (s.c >= 0) consonant(ctx, pn, t, v.cons[s.c], v.consLen, amp * 0.6);
      t += dur + (s.gap ? dur * 0.6 : 0);
    });
    env.gain.linearRampToValueAtTime(0.0001, t + 0.03);
    osc.start(t0); osc.stop(t + 0.06);
    for (const o of extra) { o.start(t0); o.stop(t + 0.06); }
    return t + 0.06 - ctx.currentTime;
  }

  function consonant(ctx, dest, t, freq, len, amp) {
    const src = ctx.createBufferSource(); src.buffer = A().noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5;
    const g = ctx.createGain(); g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
  }

  // ---------------- a monster species' noise ----------------
  const STYLES = ['growl', 'chitter', 'warble', 'screech', 'croak'];
  const monVoices = new Map();
  function monsterVoice(m) {
    const key = m.sp ? m.sp.id : m.type || 'beast';
    if (monVoices.has(key)) return monVoices.get(key);
    const rng = N.makeRng(hashStr(String(key)));
    const size = m.sp ? m.sp.size : ({ leviathan: 90, mite: 6, serpent: 22, jelly: 18 }[m.type] || 16);
    const v = {
      style: m.type === 'leviathan' ? 'growl' : m.type === 'mite' ? 'chitter' : STYLES[rng.int(0, STYLES.length - 1)],
      f0: Math.max(28, Math.min(900, 2600 / Math.max(4, size) * rng.range(0.6, 1.5))), // bigger is deeper
      fm: rng.range(1.2, 3.6), fmIndex: rng.range(0.3, 2.5), wave: WAVES[rng.int(0, WAVES.length - 1)],
      flutter: rng.range(12, 40), noise: rng.range(0.1, 0.6), len: rng.range(0.25, 0.6), big: size > 60,
    };
    monVoices.set(key, v);
    return v;
  }
  const MMOODS = {
    angry: { pitch: 0.8, len: 1.4, vol: 1.2, slope: -0.3, reps: 1 },
    scared: { pitch: 1.7, len: 0.45, vol: 0.9, slope: 0.5, reps: 3 },
    idle: { pitch: 1, len: 0.7, vol: 0.55, slope: 0.1, reps: 1 },
    hurt: { pitch: 1.4, len: 0.5, vol: 1.1, slope: -0.5, reps: 1 },
  };

  function cry(v, mood, pan, vol) {
    const ctx = A().ctx, dest = out();
    if (!ctx || !dest) return 0;
    const M = MMOODS[mood] || MMOODS.idle, amp = 0.45 * vol * M.vol * (v.big ? 1.4 : 1);
    const pn = ctx.createStereoPanner(); pn.pan.value = pan; pn.connect(dest);
    let t = ctx.currentTime + 0.02;
    const end0 = t;
    for (let r = 0; r < M.reps; r++) {
      const dur = v.len * M.len * (0.8 + Math.random() * 0.4), f = v.f0 * M.pitch * (0.9 + Math.random() * 0.2);
      if (v.style === 'chitter') { // a burst of clicks
        const n = Math.round(4 + dur * 25);
        for (let i = 0; i < n; i++) {
          const ti = t + i * dur / n, o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'square'; o.frequency.value = f * 2 * (0.7 + Math.random() * 0.8);
          g.gain.setValueAtTime(amp * 0.5, ti); g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.02);
          o.connect(g); g.connect(pn); o.start(ti); o.stop(ti + 0.03);
        }
      } else {
        const o = ctx.createOscillator(), env = ctx.createGain(), filt = ctx.createBiquadFilter();
        o.type = v.style === 'warble' ? 'sine' : v.style === 'screech' ? 'sawtooth' : v.wave;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f * Math.pow(2, M.slope * 2)), t + dur);
        const mod = ctx.createOscillator(), mg = ctx.createGain(); // FM: makes it sound alive and strange
        mod.frequency.value = v.style === 'growl' || v.style === 'croak' ? v.flutter : f * v.fm;
        mg.gain.value = v.style === 'growl' || v.style === 'croak' ? f * 0.25 : f * v.fmIndex;
        mod.connect(mg); mg.connect(o.frequency);
        filt.type = v.style === 'screech' ? 'bandpass' : 'lowpass'; filt.Q.value = v.style === 'screech' ? 6 : 1;
        filt.frequency.setValueAtTime(v.style === 'screech' ? f * 3 : f * 6, t);
        filt.frequency.linearRampToValueAtTime(v.style === 'screech' ? f * 5 : f * 3, t + dur);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.05, dur * 0.2));
        env.gain.setValueAtTime(amp, t + dur * 0.6);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(filt); filt.connect(env); env.connect(pn);
        o.start(t); o.stop(t + dur + 0.05); mod.start(t); mod.stop(t + dur + 0.05);
        if (v.noise > 0.15 && mood !== 'scared') { // breath, rasp
          const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
          ns.buffer = A().noiseBuf; ns.loop = true; nf.type = 'lowpass'; nf.frequency.value = Math.min(4000, f * 8);
          ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(amp * v.noise, t + dur * 0.3);
          ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          ns.connect(nf); nf.connect(ng); ng.connect(pn); ns.start(t, Math.random() * 0.5); ns.stop(t + dur + 0.05);
        }
      }
      t += dur + 0.06;
    }
    return t - end0;
  }

  // ---------------- who's talking, and when ----------------
  function place(g, o) { // left/right and how loud, from where it is on screen
    const s = g.ship, hw = N.view.w / 2, d = Math.hypot(o.x - s.x, o.y - s.y);
    const pan = Math.max(-1, Math.min(1, (o.x - s.x) / hw));
    const vol = Math.max(0.25, 1 - d / (Math.hypot(N.view.w, N.view.h) * 0.6));
    return [pan * 0.8, vol];
  }
  function room() {
    const ctx = A().ctx;
    if (!ctx || !window.SETTINGS.voices || !(S().volume > 0)) return false;
    active = active.filter((e) => e > ctx.currentTime);
    return active.length < S().maxAtOnce;
  }
  const onScreen = (g, o) => Math.abs(o.x - g.ship.x) < N.view.w / 2 + (o.r || 0) && Math.abs(o.y - g.ship.y) < N.view.h / 2 + (o.r || 0);

  function shipMood(e) {
    if (e.wingman) return 'friendly';
    if (N.hostileToPlayer(e)) return 'hostile';
    return N.attitude(e.faction).word === 'FRIENDLY' || N.attitude(e.faction).word === 'ALLIED' ? 'friendly' : 'neutral';
  }
  function monsterMood(g, m) {
    if (m.fleeT > 0) return 'scared';
    if (m.angry || m.target === g.ship) return 'angry';
    return 'idle';
  }

  N.voices = {
    // A ship says something. why: 'arrive', 'hurt' (you shot it), 'attack' (it's shooting at you), 'chatter'.
    ship(g, e, why) {
      if (!e || e.dead || !e.faction || !room()) return;
      const now = g.time;
      if (why === 'hurt' && now < (e.voiceHurt || 0)) return;
      if (why === 'attack' && (now < (e.voiceAtk || 0) || !g.rng.chance(S().attackChance))) return;
      if (why === 'hurt') e.voiceHurt = now + S().hurtCooldown;
      if (why === 'attack') e.voiceAtk = now + S().attackCooldown;
      const [pan, vol] = place(g, e);
      const mood = why === 'hurt' ? 'hurt' : why === 'attack' ? 'attack' : shipMood(e);
      const len = speak(shipVoice(e.faction), mood, pan, vol * (e.capital ? 1.3 : 1));
      if (len) active.push(A().ctx.currentTime + len);
    },
    monster(g, m, why) {
      if (!m || m.dead || m.hidden || (m.egg > 0) || !room()) return;
      if (why === 'hurt' && g.time < (m.voiceHurt || 0)) return;
      if (why === 'hurt') m.voiceHurt = g.time + S().hurtCooldown;
      const [pan, vol] = place(g, m);
      const len = cry(monsterVoice(m), why === 'hurt' ? (m.fleeT > 0 ? 'scared' : 'hurt') : monsterMood(g, m), pan, vol);
      if (len) active.push(A().ctx.currentTime + len);
    },
    // Each frame: now and then, something on screen pipes up.
    update(g, dt) {
      if (!window.SETTINGS.voices) return;
      g.voiceT = (g.voiceT === undefined ? 2 : g.voiceT) - dt;
      if (g.voiceT > 0) return;
      const C = S().chatterSeconds;
      g.voiceT = C[0] + Math.random() * (C[1] - C[0]);
      const ships = g.enemies.filter((e) => !e.dead && !e.parked && e.faction && onScreen(g, e));
      const mons = g.monsters.filter((m) => !m.dead && !m.hidden && !(m.egg > 0) && onScreen(g, m));
      const all = ships.length + mons.length;
      if (!all) return;
      const i = Math.floor(Math.random() * all);
      if (i < ships.length) this.ship(g, ships[i], 'chatter');
      else this.monster(g, mons[i - ships.length], 'chatter');
    },
    // A ship group arrives: one of them speaks for it (other groups may talk over it).
    arrive(g, e) {
      if (e.group) {
        g.voiceGroups = g.voiceGroups || {};
        if (g.voiceGroups[e.group] && g.time - g.voiceGroups[e.group] < 20) return;
        g.voiceGroups[e.group] = g.time;
      }
      this.ship(g, e, 'arrive');
    },
    // For trying voices out (from the browser console): N.voices.demo(n) plays n random factions in every mood.
    demo(n = 3, gap = 1.6) {
      const out = [];
      for (let k = 0; k < n; k++) {
        const f = { hullSeed: Math.floor(Math.random() * 1e9) }, v = shipVoice(f);
        out.push(`voice ${k + 1}: ${Math.round(v.f0)} Hz ${v.wave}${v.ring ? ' metallic' : ''}`);
        ['neutral', 'friendly', 'hostile', 'hurt'].forEach((mood, j) => setTimeout(() => speak(v, mood, 0, 1), (k * 4 + j) * gap * 1000));
      }
      return out;
    },
    shipVoice, monsterVoice, speak, cry,
  };
})(window.NWH);
