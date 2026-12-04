// The monster parts kit.
//
// A creature species is a small "species card": a body, some add-ons, some behaviours and a few numbers.
// The game makes up cards itself (makeSpecies). Later an AI can write cards in exactly the same format;
// every card, wherever it came from, goes through validateSpecies, which clamps it to the rules.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];

  // What a card may use. `strange` = how strange space must be before it can turn up.
  N.CREATURE_KIT = {
    bodies: {
      blob:    { strange: 0,   size: [10, 26], nouns: ['Blob', 'Drifter', 'Polyp'] },
      chain:   { strange: 0,   size: [8, 13],  nouns: ['Eel', 'Worm', 'Wyrm'] },
      shell:   { strange: 0,   size: [12, 30], nouns: ['Urchin', 'Shell', 'Burr'] },
      manta:   { strange: 0,   size: [16, 34], nouns: ['Ray', 'Manta', 'Glider'] },
      ring:    { strange: 0.2, size: [14, 30], nouns: ['Choir', 'Halo', 'Ring'] },
      cluster: { strange: 0.4, size: [14, 28], nouns: ['Cluster', 'Brood', 'Knot'] },
      lattice: { strange: 0.6, size: [16, 34], nouns: ['Lattice', 'Prism', 'Geode'] },
    },
    addons: { tentacles: [0, 8], spikes: [0, 12], eyes: [0, 5], jaws: [0, 1], fins: [0, 4], core: [0, 1], plates: [0, 5] },
    behaviors: {
      bite: 0, spit: 0, charge: 0, orbit: 0, armored: 0, graze: 0,     // anywhere
      zap: 0.2, split: 0.2,                                           // odd space
      eggs: 0.4, mimic: 0.4,                                          // strange space
      blink: 0.6, pull: 0.6,                                          // weird space
    },
    movement: ['charge', 'orbit', 'blink'], // a creature has at most one of these
    tempers: ['predator', 'territorial', 'grazer'],
    limits: { size: [6, 60], toughness: [4, 900], speed: [40, 320], damage: [1, 30], group: [1, 8] },
  };

  const ADJ = ['Pale', 'Hollow', 'Ember', 'Ink', 'Glass', 'Static', 'Bone', 'Velvet', 'Rust', 'Ash', 'Frost', 'Choir', 'Weeping',
    'Gilded', 'Feral', 'Silent', 'Burning', 'Drowned', 'Hungry', 'Grey'];
  const COLORS = ['#ff6bd6', '#9dff5c', '#5ce1ff', '#ffb05c', '#c77dff', '#ff5c7a', '#e0ff5c', '#5cffb0', '#ffd84a', '#7da0ff'];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

  // What a creature can crave: a supply floating free (water, rations, one rare earth), or drifting cargo pods.
  const APPETITES = ['water', 'food', 'Ce', 'Nd', 'Dy', 'Tb', 'pod'];
  N.CREATURE_KIT.appetites = APPETITES;

  // Check a card against the rules: unknown parts are dropped, numbers clamped. Returns a safe card.
  N.validateSpecies = function (card, strange) {
    const K = N.CREATURE_KIT, L = K.limits, c = card || {};
    const sx = strange === undefined ? 1 : strange;
    const body = K.bodies[c.body] && K.bodies[c.body].strange <= sx ? c.body : 'blob';
    let behaviors = (Array.isArray(c.behaviors) ? c.behaviors : []).filter((b) => K.behaviors[b] !== undefined && K.behaviors[b] <= sx);
    behaviors = [...new Set(behaviors)];
    const moves = behaviors.filter((b) => K.movement.includes(b));
    if (moves.length > 1) behaviors = behaviors.filter((b) => !K.movement.includes(b) || b === moves[0]);
    if (!behaviors.includes('bite')) behaviors.unshift('bite'); // everything bites
    const addons = {};
    for (const k in K.addons) addons[k] = Math.round(clamp((c.addons || {})[k] || 0, K.addons[k][0], K.addons[k][1]));
    return {
      id: String(c.id || 'sp' + Math.floor(Math.random() * 1e9)),
      name: String(c.name || 'Nameless Thing').slice(0, 32),
      lore: String(c.lore || '').slice(0, 140),
      color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#c77dff',
      body, addons, behaviors,
      temper: K.tempers.includes(c.temper) ? c.temper : 'predator',
      size: clamp(c.size, L.size[0], L.size[1]),
      toughness: clamp(c.toughness, L.toughness[0], L.toughness[1]),
      speed: clamp(c.speed, L.speed[0], L.speed[1]),
      damage: clamp(c.damage, L.damage[0], L.damage[1]),
      group: [Math.round(clamp((c.group || [1, 1])[0], L.group[0], L.group[1])), Math.round(clamp((c.group || [1, 1])[1], L.group[0], L.group[1]))],
      strange: clamp(c.strange || 0, 0, 1),
      orbs: Math.round(clamp(c.orbs || 4, 3, 6)),
      appetite: APPETITES.includes(c.appetite) ? c.appetite : null, // something it craves (or nothing)
      seen: !!c.seen,
    };
  };

  // The game's own designer: rolls a card from the kit. Stranger space, stranger cards.
  N.makeSpecies = function (rng, strange) {
    const K = N.CREATURE_KIT, sx = strange || 0;
    const bodies = Object.keys(K.bodies).filter((b) => K.bodies[b].strange <= sx);
    const body = pick(rng, bodies);
    const B = K.bodies[body];
    const size = rng.range(B.size[0], B.size[1]) * (1 + 0.5 * sx);
    const unlocked = Object.keys(K.behaviors).filter((b) => b !== 'bite' && K.behaviors[b] <= sx);
    const behaviors = ['bite'];
    const nBeh = rng.int(1, 2 + (sx >= 0.4 ? 1 : 0));
    for (let i = 0; i < nBeh; i++) {
      const b = pick(rng, unlocked);
      if (behaviors.includes(b)) continue;
      if (K.movement.includes(b) && behaviors.some((x) => K.movement.includes(x))) continue;
      behaviors.push(b);
    }
    const temper = behaviors.includes('graze') ? 'grazer' : rng.chance(0.6) ? 'predator' : 'territorial';
    const small = size < 14;
    const addons = {
      tentacles: rng.chance(0.4) ? rng.int(2, 8) : 0,
      spikes: body === 'shell' ? rng.int(6, 12) : rng.chance(0.25) ? rng.int(3, 8) : 0,
      eyes: rng.chance(0.6) ? rng.int(1, 5) : 0,
      jaws: rng.chance(0.5) ? 1 : 0,
      fins: rng.chance(0.3) ? rng.int(2, 4) : 0,
      core: rng.chance(0.5) ? 1 : 0,
      plates: behaviors.includes('armored') ? rng.int(2, 5) : 0,
    };
    const name = `${pick(rng, ADJ)} ${pick(rng, B.nouns)}`;
    const words = [
      `${body === 'chain' ? 'Segmented' : body.charAt(0).toUpperCase() + body.slice(1)}-bodied`,
      addons.tentacles ? `${addons.tentacles} tentacles` : null,
      behaviors.includes('spit') ? 'spits' : null,
      behaviors.includes('zap') ? 'zaps' : null,
      behaviors.includes('split') ? 'splits when killed' : null,
      behaviors.includes('eggs') ? 'lays eggs' : null,
      behaviors.includes('mimic') ? 'hides among rocks' : null,
      behaviors.includes('blink') ? 'blinks through space' : null,
      behaviors.includes('pull') ? 'pulls prey in' : null,
      behaviors.includes('armored') ? 'armored' : null,
      temper === 'grazer' ? 'eats rocks' : null,
    ].filter(Boolean);
    return N.validateSpecies({
      id: 'sp' + Math.floor(rng() * 1e9),
      name, lore: words.join(', ') + '.',
      color: pick(rng, COLORS),
      body, addons, behaviors, temper,
      size,
      toughness: size * size * 0.35 * (1 + sx) * (behaviors.includes('armored') ? 1.3 : 1),
      speed: Math.max(50, 270 - size * 4) * rng.range(0.85, 1.15),
      damage: 3 + size * 0.3,
      group: small ? [2, 5] : rng.chance(0.15) ? [2, 3] : [1, 1],
      strange: sx,
      orbs: rng.int(3, 6),
      appetite: rng.chance(S().creatures.appetiteChance) ? N.weighted(rng, S().creatures.appetiteWeights) : null,
    }, sx);
  };

  // Which species turns up: often one you've met this run, otherwise a brand-new one (added to the bestiary).
  N.pickSpecies = function (g, rng) {
    const sx = g.strange || 0, C = S().creatures;
    const known = g.bestiary.filter((sp) => sp.strange <= sx + 0.05);
    if (known.length >= 2 && rng.chance(C.reuseChance)) return known[rng.int(0, known.length - 1)];
    let sp = N.makeSpecies(rng, sx);
    for (let k = 0; k < 6 && g.bestiary.some((o) => o.name === sp.name); k++) sp = N.makeSpecies(rng, sx); // every species its own name
    g.bestiary.push(sp);
    if (g.bestiary.length > C.maxBestiary) g.bestiary.shift();
    return sp;
  };

  // ---------------- Hatching rocks ----------------
  // A cocoon is an ordinary-looking big rock with something inside. When you come near it wakes: after a moment it
  // shakes and cracks, then bursts and the creature comes out. Break it open early and what comes out is smaller.
  N.updateCocoons = function (g, dt) {
    const C = S().creatures, s = g.ship;
    for (const a of g.asteroids) {
      const c = a.cocoon;
      if (!c || a.dead) continue;
      if (!c.awake) {
        if (g.alive && Math.hypot(a.x - s.x, a.y - s.y) < C.hatchWakeDistance) c.awake = true;
        continue;
      }
      if (c.wait > 0) { c.wait -= dt; continue; }
      if (c.shake === 0) N.audio.rumble(C.hatchShakeSeconds);
      c.shake = Math.min(1, c.shake + dt / C.hatchShakeSeconds);
      if (c.shake >= 1) N.combat.breakAsteroid(g, a, 0, 0); // breakAsteroid lets the creature out
    }
  };

  // Called by breakAsteroid when a cocoon rock breaks, whether it burst by itself or was shot apart.
  N.releaseCocoon = function (g, a) {
    const c = a.cocoon, rng = g.rng;
    a.cocoon = null;
    const ripe = c.shake >= 1;
    const out = N.spawnSpecies(g, c.sp, a.x, a.y, a.vx, a.vy, { scale: ripe ? 1.15 : 0.7, hatchling: true });
    for (const m of out) {
      const ang = rng.range(0, Math.PI * 2);
      m.vx += Math.cos(ang) * 60; m.vy += Math.sin(ang) * 60;
      m.x += Math.cos(ang) * a.r * 0.3; m.y += Math.sin(ang) * a.r * 0.3;
      g.monsters.push(m);
    }
    const near = Math.abs(a.x - g.ship.x) < N.view.w / 2 + 100 && Math.abs(a.y - g.ship.y) < N.view.h / 2 + 100;
    if (near) {
      g.say(ripe ? 'THE ROCK BURST OPEN! SOMETHING CAME OUT OF IT!' : 'SOMETHING WAS INSIDE THAT ROCK!', N.COLORS.red);
      N.audio.bite(true);
    }
  };

  // Make the creatures of a species: real monsters (type 'kit') the game's monster code runs.
  N.spawnSpecies = function (g, sp, x, y, vx, vy, opts = {}) {
    const rng = g.rng, M = S().monsters, list = [];
    const n = opts.count || rng.int(sp.group[0], sp.group[1]);
    const group = 'k' + Math.floor(rng() * 1e9);
    for (let i = 0; i < n; i++) {
      const scale = opts.scale || 1;
      const r = sp.size * scale * rng.range(0.9, 1.1);
      const m = {
        kind: 'monster', type: 'kit', sp, name: sp.name, color: sp.color,
        x: x + (n > 1 ? rng.range(-50, 50) : 0), y: y + (n > 1 ? rng.range(-50, 50) : 0),
        vx, vy, angle: rng.range(0, Math.PI * 2),
        r, hp: sp.toughness * scale * M.hpScale, maxHp: sp.toughness * scale * M.hpScale,
        speed: sp.speed, accel: sp.speed * 1.6, temper: sp.temper, sense: 800,
        bite: sp.damage * scale, biteCool: 1.0,
        flash: 0, cool: rng.range(0.5, 1.5), think: 0, phase: rng.range(0, 6.28),
        target: null, revenge: null, angry: false, fleeT: 0, seen: false, dead: false,
        biteAnim: 0, zapT: 0, zapTo: null, wander: rng.range(-0.4, 0.4),
        group: n > 1 ? group : null,
        blinkT: rng.range(2, 5), eggT: rng.range(6, 12), chargeT: rng.range(1, 3), windup: 0, dash: 0,
        hidden: sp.behaviors.includes('mimic') && !opts.hatchling,
        egg: opts.egg || 0,
        isSplit: !!opts.isSplit,
        zap: sp.behaviors.includes('zap') ? { damage: 6 + sp.damage * 0.3, range: 200, cool: 2.2 } : null,
      };
      if (sp.body === 'chain') {
        m.gap = r * 1.25;
        m.segments = [];
        const segs = Math.round(5 + r * 0.6);
        for (let k = 1; k <= segs; k++) m.segments.push({ x: m.x, y: m.y, r: r * (1 - (k / segs) * 0.6) });
      }
      if (m.hidden) { // a mimic looks like a rock until something comes close
        const verts = [], nv = rng.int(8, 12);
        for (let k = 0; k < nv; k++) { const a = (k / nv) * Math.PI * 2, rr = r * 1.3 * rng.range(0.75, 1.1); verts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
        m.rockVerts = verts;
      }
      list.push(m);
    }
    return list;
  };
})(window.NWH);
