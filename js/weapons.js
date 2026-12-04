// Procedural weapons. Every weapon is a mix of a firing pattern, a projectile and a few odd traits,
// so no two finds are quite alike. The same generator arms enemy ships, so you can take their guns.
(function (N) {
  const S = () => window.SETTINGS;

  const PATTERNS = {
    single:  { angles: [0], ammo: 1, cool: 1.0, word: '' },
    twin:    { angles: [0, 0], ammo: 2, cool: 1.1, word: 'Twin' },
    spread3: { angles: [-0.18, 0, 0.18], ammo: 2, cool: 1.3, word: 'Fan' },
    spread5: { angles: [-0.32, -0.16, 0, 0.16, 0.32], ammo: 3, cool: 1.6, word: 'Wide Fan' },
  };
  // damage is per shot at power 1; rounds is what it would carry at power 1 (more power = fewer rounds).
  const PROJECTILES = {
    bolt: { speed: 650, damage: 6, cool: 0.16, life: 1.1, r: 2, rounds: 72, nouns: ['Blaster', 'Bolter', 'Needler', 'Repeater'] },
    slug: { speed: 380, damage: 12, cool: 0.45, life: 1.6, r: 4, rounds: 36, nouns: ['Slugger', 'Cannon', 'Mass Driver', 'Hammer'] },
    mine: { speed: 90, damage: 25, cool: 0.9, life: 8, r: 6, rounds: 14, nouns: ['Mine Layer', 'Mine Thrower', 'Bomb Rack'] },
    // Energy guns: no rounds. They drain PULSE, more per shot than the Pulse Blaster, and hit harder.
    energy: { speed: 760, damage: 6, cool: 0.22, life: 1.0, r: 3, rounds: 0, nouns: ['Laser', 'Ion Cannon', 'Plasma Lance', 'Photon Rifle', 'Arc Gun'] },
  };
  // Pulse Blaster refits, bought at stations. Each shot costs pulse, so more directions drain it faster.
  N.REFITS = {
    fan:   { name: 'Fan Refit',       label: 'a 3-shot fan',          angles: [-0.15, 0, 0.15] },
    rear:  { name: 'Tail Gun Refit',  label: 'front and rear',        angles: [0, Math.PI] },
    sides: { name: 'Broadside Refit', label: 'front and both sides',  angles: [0, Math.PI / 2, -Math.PI / 2] },
    star:  { name: 'Star Refit',      label: 'all four directions',   angles: [0, Math.PI / 2, Math.PI, -Math.PI / 2] },
  };
  // What each kind of gun's shots look like, so the name tells you what you'll see.
  const SHAPES = {
    Blaster: 'blob', Bolter: 'bolt', Needler: 'needle', Repeater: 'pair',
    Slugger: 'ring', Cannon: 'blob', 'Mass Driver': 'diamond', Hammer: 'cross',
    'Mine Layer': 'mine', 'Mine Thrower': 'mine', 'Bomb Rack': 'mine',
    Laser: 'needle', 'Ion Cannon': 'blob', 'Plasma Lance': 'bolt', 'Photon Rifle': 'pair', 'Arc Gun': 'cross',
  };
  const ENERGY_COLORS = ['#7df9ff', '#ff6bff', '#fffb7d', '#8dff8d', '#9db4ff'];
  const SHOT_COLORS = ['#ff4fd8', '#4ffcff', '#ffe14f', '#7dff4f', '#ff8a3d', '#b48cff', '#ff5f5f', '#4f9dff'];
  const WAVES = ['square', 'sawtooth', 'triangle', 'sine'];
  // Spread guns fire several shots; each one hits a bit less hard.
  const SHOT_SHARE = { single: 1, twin: 0.75, spread3: 0.6, spread5: 0.45 };

  // Give a weapon its power, look and sound. Older saved weapons get theirs from their name, so they stay the same.
  function dress(w, rng) {
    if (w.starter || w.look) return w;
    const noun = Object.keys(SHAPES).find((k) => w.name.endsWith(k)) || 'Bolter';
    const J = PROJECTILES[w.proj] || PROJECTILES.bolt;
    w.power = w.power || 1.3 + 2.7 * Math.pow(rng(), 1.7); // mostly a bit stronger, sometimes much stronger
    w.damage = Math.max(S().gun.damage + 1, J.damage * w.power * (SHOT_SHARE[w.pattern] || 1));
    if (w.proj === 'energy') {
      // No rounds: each shot drains PULSE in proportion to the damage it does (a little less efficient than the Pulse Blaster).
      w.energy = true;
      const shots = ({ single: 1, twin: 2, spread3: 3, spread5: 5 })[w.pattern] || 1;
      w.pulseCost = Math.max(1.5, Math.round((w.damage * shots / S().gun.damage) * rng.range(1.0, 1.25) * 2) / 2);
      delete w.rounds;
    } else if (w.rounds === undefined || !w.dressed) {
      w.rounds = Math.max(3, Math.round(J.rounds / w.power * rng.range(0.85, 1.15)));
    }
    const palette = w.proj === 'energy' ? ENERGY_COLORS : SHOT_COLORS;
    w.look = { shape: SHAPES[noun] || 'needle', color: palette[rng.int(0, palette.length - 1)], size: 1.5 + w.power * 0.8 };
    const heavy = w.proj === 'slug' ? 0.5 : w.proj === 'mine' ? 0.35 : w.proj === 'energy' ? 1.3 : 1;
    w.sound = {
      wave: w.proj === 'energy' ? (rng.chance(0.5) ? 'sine' : 'triangle') : WAVES[rng.int(0, WAVES.length - 1)], // energy guns sound smoother
      f0: rng.range(300, 1500) * heavy / Math.sqrt(w.power),
      slide: rng.range(0.2, 0.9),
      dur: 0.05 + 0.04 * w.power,
      noise: rng.chance(0.35),
    };
    w.dressed = true;
    return w;
  }

  N.dressWeapon = function (w) { // for weapons from older saves
    let h = 0;
    for (const ch of w.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return dress(w, N.makeRng(h));
  };
  const MODS = {
    homing: 'Seeking',
    split: 'Splitting',
    pierce: 'Piercing',
    wobble: 'Wobbling',
  };

  N.starterWeapon = function () {
    const G = S().gun;
    return {
      name: 'Pulse Blaster', pattern: 'single', proj: 'bolt', mods: [],
      speed: G.bulletSpeed, damage: G.damage, cooldown: G.cooldown, life: G.bulletLife,
      energy: true, // runs on recharging PULSE energy, never runs out for good
      starter: true, // always in slot 1; can take a refit
    };
  };

  N.makeWeapon = function (rng) {
    const W = S().weapons;
    const pattern = N.weighted(rng, W.patternWeights);
    const proj = N.weighted(rng, W.projectileWeights);
    const P = PATTERNS[pattern], J = PROJECTILES[proj];
    const mods = [];
    for (const m in W.modChances) {
      if (mods.length < 2 && rng.chance(W.modChances[m])) mods.push(m);
    }
    if (proj === 'mine') { // mines don't wobble or split
      const keep = mods.filter((m) => m === 'homing' || m === 'pierce');
      mods.length = 0;
      mods.push(...keep);
    }
    const vary = () => rng.range(0.85, 1.15);
    const nameParts = mods.map((m) => MODS[m]);
    if (P.word) nameParts.push(P.word);
    const kind = proj === 'mine' ? N.weighted(rng, S().mines.kindWeights) : null; // Limpet, Hornet or Kraken
    if (kind) nameParts.push(kind);
    nameParts.push(J.nouns[rng.int(0, J.nouns.length - 1)]);
    return dress({
      name: nameParts.join(' '),
      pattern, proj, mods, ...(kind ? { reach: S().mines.kinds[kind] } : {}),
      speed: J.speed * vary(),
      cooldown: J.cool * P.cool * vary(),
      life: J.life * vary(),
    }, rng);
  };

  // Fire a weapon from a ship (the player or an enemy).
  N.fireWeapon = function (g, w, shooter, owner, damageScale = 1) {
    if (!w.starter && !w.look) N.dressWeapon(w);
    const P = PATTERNS[w.pattern] || PATTERNS.single, J = PROJECTILES[w.proj] || PROJECTILES.bolt;
    const angles = w.angles || P.angles; // a refitted Pulse Blaster brings its own directions
    // In your hands a found gun hits at full power; other ships use theirs at the old, gentler strength.
    const dmg = owner === 'player' ? w.damage : w.damage / (w.power || 1);
    const c = Math.cos(shooter.angle), s = Math.sin(shooter.angle);
    const nose = shooter.r + 4;
    angles.forEach((da, i) => {
      let ox = 0, oy = 0;
      if (w.pattern === 'twin') {
        const side = i ? 1 : -1;
        ox = -s * 6 * side;
        oy = c * 6 * side;
      }
      const ang = shooter.angle + da;
      g.bullets.push({ // from whichever side of the ship it fires
        x: shooter.x + Math.cos(ang) * nose + ox,
        y: shooter.y + Math.sin(ang) * nose + oy,
        bvx: shooter.vx + Math.cos(ang) * w.speed,
        bvy: shooter.vy + Math.sin(ang) * w.speed,
        vx: 0, vy: 0,
        life: w.life, age: 0,
        owner, shooter: owner === 'player' ? null : shooter, shooterName: shooter.name || '',
        hitsPlayer: owner !== 'player' && shooter.target === g.ship,
        damage: dmg * damageScale,
        look: w.look || null,
        proj: w.proj,
        r: J.r,
        homing: w.mods.includes('homing'),
        wobble: w.mods.includes('wobble'),
        split: w.mods.includes('split'),
        pierce: w.mods.includes('pierce') ? 3 : 0,
        reach: w.proj === 'mine' ? mineReach(w) : 0,
        color: owner === 'player' ? (w.look ? w.look.color : N.COLORS.white) : shooter.color,
      });
    });
  };

  // How far a mine reaches (times a canister's pull). Older mine weapons without one go by their name, else 2.
  function mineReach(w) {
    if (w.reach) return w.reach;
    const K = S().mines.kinds, k = Object.keys(K).find((n) => w.name.includes(n));
    return k ? K[k] : 2;
  }

  // Would this mine go for that? Yours tell friend from foe; a ship's go for you (if it's hostile to you or
  // after you), for ships it's at war with or fighting, and for the monster it's fighting.
  N.mineFoe = function (g, b, o) {
    if (!o || o.dead) return false;
    const s = b.shooter;
    if (o === g.ship) return b.owner !== 'player' && g.alive && (b.hitsPlayer || !!(s && s.faction && N.hostileToPlayer(s)));
    if (o.kind === 'monster') {
      if (o.hidden || o.egg > 0) return false;
      if (b.owner === 'player') return !o.pet;
      return !!s && s.target === o && !N.petTruce(g, o, s);
    }
    if (o.faction && !o.verts) {
      if (o.parked) return false;
      if (b.owner === 'player') return !o.wingman && (N.hostileToPlayer(o) || o.target === g.ship || o.revenge === g.ship);
      if (!s || o === s || o.faction === s.faction) return false;
      return o === s.target || N.atWar(s.faction, o.faction);
    }
    return false;
  };

  // The nearest foe within the mine's reach (measured to its edge).
  function mineTarget(g, b) {
    let best = null, bd = S().mines.baseRange * (b.reach || 2);
    const consider = (o) => { const d = Math.hypot(o.x - b.x, o.y - b.y) - (o.r || 0); if (d < bd && N.mineFoe(g, b, o)) { bd = d; best = o; } };
    if (b.owner !== 'player') consider(g.ship);
    for (const e of g.enemies) consider(e);
    for (const m of g.monsters) consider(m);
    return best;
  }

  function nearestTarget(g, b) {
    let best = null, bestD = 650 * 650;
    const consider = (o) => {
      const dx = o.x - b.x, dy = o.y - b.y, d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = o; }
    };
    if (b.owner === 'player') {
      for (const e of g.enemies) if (!e.dead) consider(e);
      if (!best) for (const m of g.monsters || []) if (!m.dead) consider(m);
      if (!best) for (const a of g.asteroids) if (!a.dead) consider(a);
    } else {
      const t = b.shooter && b.shooter.target;
      if (t && !t.dead && (t.life === undefined || t.life > 0)) consider(t);
    }
    return best;
  }

  N.updateProjectiles = function (g, dt) {
    const born = [];
    for (const b of g.bullets) {
      if (b.life <= 0) continue;
      b.age += dt;
      b.life -= dt;
      let rushing = false;
      if (b.proj === 'mine') { // mines coast to a stop, then rush at any foe that comes within reach
        const M = S().mines, t = b.age > M.armSeconds ? mineTarget(g, b) : null;
        if (t) {
          rushing = true;
          const dx = t.x - b.x, dy = t.y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 6 * dt);
          b.bvx += ((t.vx || 0) + (dx / d) * M.rushSpeed - b.bvx) * k; // reeled in like a canister, but at it
          b.bvy += ((t.vy || 0) + (dy / d) * M.rushSpeed - b.bvy) * k;
          if (t === g.ship) b.hitsPlayer = true;
          if (!b.rushing && (t === g.ship || b.owner === 'player')) N.audio.mineLock(t === g.ship);
        } else {
          const k = Math.exp(-1.2 * dt);
          b.bvx *= k;
          b.bvy *= k;
        }
        b.rushing = rushing;
      }
      if (b.homing && b.age > 0.1 && !rushing) {
        const t = nearestTarget(g, b);
        if (t) {
          const sp = Math.hypot(b.bvx, b.bvy) || 1;
          const cur = Math.atan2(b.bvy, b.bvx);
          let diff = Math.atan2(t.y - b.y, t.x - b.x) - cur;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          const turn = Math.max(-3 * dt, Math.min(3 * dt, diff));
          b.bvx = Math.cos(cur + turn) * sp;
          b.bvy = Math.sin(cur + turn) * sp;
        }
      }
      let vx = b.bvx, vy = b.bvy;
      if (b.wobble) {
        const sp = Math.hypot(vx, vy) || 1;
        const w = Math.cos(b.age * 14) * sp * 0.35;
        vx += (-b.bvy / sp) * w;
        vy += (b.bvx / sp) * w;
      }
      b.vx = vx;
      b.vy = vy;
      b.x += vx * dt;
      b.y += vy * dt;
      if (b.split && b.age > 0.3) {
        b.life = 0;
        const cur = Math.atan2(b.bvy, b.bvx), sp = Math.hypot(b.bvx, b.bvy);
        for (const da of [-0.4, 0, 0.4]) {
          born.push({ ...b, split: false, age: 0, life: 0.8, damage: b.damage * 0.6,
            bvx: Math.cos(cur + da) * sp, bvy: Math.sin(cur + da) * sp });
        }
      }
    }
    for (const b of born) g.bullets.push(b);
  };
})(window.NWH);
