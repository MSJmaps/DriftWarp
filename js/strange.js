// Strangeness: the further you roam and the more you fight in one sitting, the stranger space gets.
// It's never shown as a number. Pausing keeps it; quitting (or a new ship) starts you back in ordinary space.
(function (N) {
  const S = () => window.SETTINGS;
  const LEVELS = ['ordinary', 'odd', 'strange', 'weird', 'impossible'];
  const MSG = [null,
    'SENSORS: SOMETHING FEELS OFF OUT HERE.',
    'SENSORS: THE READINGS ARE GETTING STRANGE.',
    'SENSORS: SPACE ITSELF IS BENDING.',
    'SENSORS: NOTHING OUT HERE MAKES SENSE ANYMORE.'];
  const VIOLET = '#c77dff';

  N.strangeLevel = (g) => Math.min(4, Math.floor((g.strange || 0) * 5));
  N.strangeWord = (level) => LEVELS[level];

  // Stability (title screen): how fast space turns strange. Remembered between games.
  // Locked in for a run (the user's call, 2026-12-03, like HARDCORE): a ship keeps the space it started in.
  // pref is the title screen's choice, for a new game; locked is the space of the ship you're flying (or of the
  // saved one waiting on the title screen), set by main.js. index is whichever is in force.
  const STAB_KEY = 'drift-warp-stability';
  let stab = null;
  N.stability = {
    locked: null,
    get pref() {
      if (stab === null) {
        stab = S().stability.start;
        try { const v = localStorage.getItem(STAB_KEY); if (v !== null && S().stability.choices[+v]) stab = +v; } catch (e) { /* ignore */ }
      }
      return stab;
    },
    get index() { return this.locked ?? this.pref; },
    get choice() { return S().stability.choices[this.index]; },
    step(d) { // (the title screen, only with no saved ship)
      const n = S().stability.choices.length;
      stab = Math.max(0, Math.min(n - 1, this.pref + d));
      try { localStorage.setItem(STAB_KEY, String(stab)); } catch (e) { /* ignore */ }
    },
    // The space a saved run started in (older saves didn't keep it: their board is the closest thing).
    of(saved) { const st = (saved && saved.stats) || {}; return st.space ?? st.board ?? this.pref; },
  };

  N.addStrange = function (g, amount) {
    amount *= N.stability.choice.rate; // stable space changes slowly, terrifying space fast
    const before = N.strangeLevel(g);
    g.strange = Math.min(1, (g.strange || 0) + amount);
    const after = N.strangeLevel(g);
    g.strangeMax = Math.max(g.strangeMax || 0, after);
    if (after > before) {
      g.say(MSG[after], VIOLET);
      N.audio.eerie(after);
      N.shuffleFactions(g); // old faces vanish, strangers appear
      N.newArea(g);         // and it counts as a new area (see areas.js)
    }
  };

  // ---------------- gravity wells ----------------
  N.makeVortex = function (g, x, y, vx, vy) {
    return {
      x, y, vx, vy,
      R: 360,                         // how far its pull reaches
      core: 28,                       // the bit that tears things apart
      strength: g.rng.range(220, 320),
      life: g.rng.range(60, 90), age: 0,
      spin: g.rng.chance(0.5) ? 1 : -1,
      angle: 0, hurtT: 0, seen: false,
    };
  };

  N.updateVortices = function (g, dt) {
    const K = N.combat, s = g.ship;
    for (const v of g.vortices) {
      v.age += dt;
      v.angle += v.spin * dt * 1.5;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.hurtT -= dt;
      const fade = Math.min(1, v.age / 3, (v.life - v.age) / 3); // grows in, fades out
      if (v.age >= v.life) { v.dead = true; continue; }
      if (!v.seen && Math.abs(v.x - s.x) < N.view.w / 2 + 100 && Math.abs(v.y - s.y) < N.view.h / 2 + 100) {
        v.seen = true;
        g.say('WARNING: GRAVITY WELL. DO NOT FLY INTO THE CENTRE.', VIOLET);
      }
      // Pull everything in, with a swirl.
      const pull = (o, mass) => {
        const dx = v.x - o.x, dy = v.y - o.y, d = Math.hypot(dx, dy);
        if (d > v.R || d < 1) return d;
        const a = v.strength * (1 - d / v.R) * fade * mass;
        o.vx += ((dx / d) * a + (-dy / d) * a * 0.6 * v.spin) * dt;
        o.vy += ((dy / d) * a + (dx / d) * a * 0.6 * v.spin) * dt;
        return d;
      };
      if (g.alive) {
        const d = pull(s, 1);
        if (d < v.core + s.r && v.hurtT <= 0) {
          v.hurtT = 0.5;
          K.hurtPlayer(g, 12, 'vortex', 'gravity well');
        }
      }
      for (const a of g.asteroids) {
        if (a.dead) continue;
        if (pull(a, 0.7) < v.core + a.r * 0.5) K.breakAsteroid(g, a, 0, 0);
      }
      for (const p of g.pickups) pull(p, 1);
      for (const p of g.pods) pull(p, 1);
      for (const e of g.enemies) {
        if (e.dead || e.parked) continue;
        if (pull(e, 0.8) < v.core + e.r && v.hurtT <= 0) K.damageEnemy(g, e, 6, null);
      }
      for (const m of g.monsters) if (!m.dead && m.type !== 'leviathan') pull(m, 0.5);
    }
    g.vortices = g.vortices.filter((v) => !v.dead);
  };
})(window.NWH);
