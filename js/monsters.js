// Space monsters: from swarms of tiny mites to leviathans that can take on a space station.
// Every kind is made up on the spot: name, colour, size, shape and temper.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const ADJ = ['Void', 'Ember', 'Glass', 'Hollow', 'Static', 'Bone', 'Ink', 'Pale', 'Cinder', 'Frost', 'Velvet', 'Rust', 'Choir', 'Ash'];
  const NOUN = {
    mite: ['Mites', 'Gnats', 'Lice', 'Fleas', 'Midges'],
    serpent: ['Eel', 'Serpent', 'Wyrm', 'Lamprey'],
    jelly: ['Jelly', 'Medusa', 'Bloom', 'Drifter'],
    leviathan: ['Leviathan', 'Behemoth', 'Titan', 'Maw'],
  };
  const COLORS = ['#ff6bd6', '#9dff5c', '#5ce1ff', '#ffb05c', '#c77dff', '#ff5c7a', '#e0ff5c', '#5cffb0'];

  function base(g, type, x, y, name, color) {
    const M = S().monsters;
    return {
      kind: 'monster', type, name, color,
      x, y, vx: 0, vy: 0, angle: g.rng.range(0, Math.PI * 2),
      flash: 0, cool: g.rng.range(0.5, 1.5), think: 0, phase: g.rng.range(0, 6.28),
      target: null, revenge: null, angry: false, fleeT: 0, seen: false, dead: false,
      bite: 0, biteCool: 1, biteAnim: 0, zapT: 0, zapTo: null,
      hpScale: M.hpScale, wander: g.rng.range(-0.4, 0.4),
    };
  }
  let strangeNow = 0; // set by the makers below, so monsters made in strange space are tougher
  const setHp = (m, hp) => { m.hp = m.maxHp = hp * S().monsters.hpScale * (1 + strangeNow); };

  // ---------------- makers ----------------
  N.makeSwarm = function (g, x, y) {
    strangeNow = g.strange || 0;
    const rng = g.rng, name = `${pick(rng, ADJ)} ${pick(rng, NOUN.mite)}`, color = pick(rng, COLORS);
    const group = 'm' + Math.floor(rng() * 1e9), list = [];
    const n = rng.int(6, 14), legs = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      const m = base(g, 'mite', x + rng.range(-60, 60), y + rng.range(-60, 60), name, color);
      Object.assign(m, { r: rng.range(4, 6), speed: rng.range(230, 280), accel: 520, temper: 'predator',
        bite: 1.5, biteCool: 1.0, sense: 700, group, legs });
      setHp(m, 4);
      list.push(m);
    }
    return list;
  };

  N.makeSerpent = function (g, x, y) {
    strangeNow = g.strange || 0;
    const rng = g.rng, r = rng.range(9, 14), n = rng.int(6, 16);
    const m = base(g, 'serpent', x, y, `${pick(rng, ADJ)} ${pick(rng, NOUN.serpent)}`, pick(rng, COLORS));
    Object.assign(m, { r, speed: rng.range(200, 250), accel: 320, temper: rng.chance(0.6) ? 'predator' : 'territorial',
      bite: 10, biteCool: 1.1, sense: 900, gap: r * 1.25, frills: rng.chance(0.5) });
    m.segments = [];
    for (let i = 1; i <= n; i++) m.segments.push({ x: x - Math.cos(m.angle) * m.gap * i, y: y - Math.sin(m.angle) * m.gap * i, r: r * (1 - (i / n) * 0.6) });
    setHp(m, 60 + n * 10);
    return m;
  };

  N.makeJelly = function (g, x, y) {
    strangeNow = g.strange || 0;
    const rng = g.rng, r = rng.range(18, 30);
    const m = base(g, 'jelly', x, y, `${pick(rng, ADJ)} ${pick(rng, NOUN.jelly)}`, pick(rng, COLORS));
    Object.assign(m, { r, speed: rng.range(50, 80), accel: 70, temper: rng.chance(0.55) ? 'grazer' : 'territorial',
      bite: 5, biteCool: 1.0, sense: 600, tentacles: rng.int(4, 8),
      zap: { damage: 8, range: 200, cool: 2.2 } });
    setHp(m, 150);
    return m;
  };

  N.makeLeviathan = function (g, x, y) {
    strangeNow = g.strange || 0;
    const rng = g.rng, r = rng.range(80, 110);
    const m = base(g, 'leviathan', x, y, `${pick(rng, ADJ)} ${pick(rng, NOUN.leviathan)}`, pick(rng, COLORS));
    Object.assign(m, { r, speed: rng.range(60, 80), accel: 40, temper: 'leviathan',
      bite: 35, biteCool: 1.5, sense: 2500, tentacles: rng.int(6, 10), eyes: rng.int(2, 4), lumps: rng.range(0.04, 0.09) });
    setHp(m, 2500);
    return m;
  };

  // ---------------- minds ----------------
  const valid = (g, t) => !!t && (t === g.ship ? g.alive : !t.dead && !t.gone && (t.life === undefined || t.life > 0));

  function nearest(list, m, range, test) {
    let best = null, bd = range;
    for (const o of list) {
      if (o === m || o.dead || o.gone) continue;
      if (test && !test(o)) continue;
      const d = dist(o, m);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  // Some kinds of monster can't stand each other. Whether two kinds are rivals is fixed (worked out from their
  // names), so the same two always fight, or always leave each other alone: something you can learn.
  function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  N.monsterRivals = function (a, b) {
    if (a === b || a.name === b.name || (a.group && a.group === b.group)) return false;
    const pair = [a.name, b.name].sort().join('|');
    return hashStr(pair) < S().monsters.rivalChance;
  };
  const huntable = (m, o) => !o.dead && !(o.egg > 0) && !o.hidden && (o.type !== 'leviathan' || m.type === 'leviathan') && N.monsterRivals(m, o);

  // Food you dumped: for each dump it notices, a monster may (baitChance) forget you and go and eat it.
  // Once it's eaten it's full for a while and leaves you be.
  function lure(m, g) {
    const M = S().monsters, bait = nearest(g.pickups, m, M.baitRange, (p) => p.bait && p.life > 0);
    if (!bait) { if (m.sated <= 0) m.lured = false; return null; }
    m.baitSeen = m.baitSeen || new Set();
    if (!m.lured && !m.baitSeen.has(bait.dumpId)) {
      m.baitSeen.add(bait.dumpId);
      if (g.rng.chance(M.baitChance)) {
        m.lured = true;
        m.angry = false;
        if (m.revenge === g.ship) m.revenge = null;
        const key = 'bait:' + (m.group || m.name);
        if (onScreen(g, m) && !g.announced.has(key + g.dumps)) { g.announced.add(key + g.dumps); g.say(`THE ${m.name.toUpperCase()} GOES FOR THE FOOD!`, m.color); }
      }
    }
    return m.lured ? bait : null;
  }

  // ---------------- a monster that's decided you're its food source ----------------
  // Feed the same monster again and again (rations dumped with J) and it may decide you're worth keeping:
  // it follows you and guards you like any animal guards its larder. It isn't tame and takes no orders.
  // Never mentioned anywhere: one quiet line in the log when it happens.
  const tameable = (m) => m.type !== 'leviathan';
  function bond(g, m) {
    const TM = S().monsters.tame, pack = m.group ? g.monsters.filter((o) => o.group === m.group && !o.dead) : [m];
    const wary = TM.shipWary[g.rng.int(0, TM.shipWary.length - 1)]; // how readily it sees other ships as a threat
    for (const o of pack) {
      o.pet = true; o.petFed = g.time; o.petWary = wary; o.petJudged = new Map(); o.petFar = 0;
      o.angry = false; o.fleeT = 0; o.target = null; o.think = 0;
      if (o.revenge === g.ship) o.revenge = null;
      o.petSide = g.rng.range(0, Math.PI * 2);
    }
    g.say(`THE ${m.name.toUpperCase()} SEEMS TO HAVE TAKEN AN INTEREST IN YOU.`, m.color);
  }
  function unbond(g, m, why) {
    const pack = m.group ? g.monsters.filter((o) => o.group === m.group && o.pet) : [m];
    for (const o of pack) { o.pet = false; o.target = null; o.think = 0; }
    if (why) g.say(why.replace('{name}', m.name.toUpperCase()), m.color);
  }
  N.unbondMonster = unbond;
  // Your monster and the stations you can dock at keep the peace: the station's guns and its people's ships
  // leave it alone, and it leaves them alone. A station that's turned on you is fair game, both ways.
  N.petTruce = function (g, m, o) {
    if (!m || !m.pet || !o || o.kind === 'monster') return false;
    if (o.turret) return !N.stationAngry(g, o);
    if (o.faction) return !N.hostileToPlayer(o) && g.stations.some((st) => !st.gone && st.faction === o.faction && !N.stationAngry(g, st));
    return false;
  };
  // Who it goes after: whatever's hurt it, other monsters near you (all of them), and some ships.
  function guardTarget(m, g) {
    const TM = S().monsters.tame, ship = g.ship, R = TM.guardRange;
    if (valid(g, m.revenge) && m.revenge !== ship && !N.petTruce(g, m, m.revenge) && dist(m, m.revenge) < 1200) return m.revenge;
    const near = (o) => dist(o, ship) < R || dist(o, m) < R * 0.6;
    let best = null, bd = Infinity;
    for (const o of g.monsters) {
      if (o === m || o.dead || o.pet || o.hidden || (o.egg > 0) || o.type === 'leviathan' || (m.group && o.group === m.group) || !near(o)) continue;
      const d = dist(o, m); if (d < bd) { bd = d; best = o; }
    }
    if (best) return best;
    for (const e of g.enemies) {
      if (e.dead || e.parked || e.wingman || !near(e) || N.petTruce(g, m, e)) continue;
      if (!m.petJudged.has(e)) m.petJudged.set(e, g.rng.chance(m.petWary)); // it sizes up each ship once
      if (!m.petJudged.get(e)) continue;
      const d = dist(e, m); if (d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    if (m.temper === 'grazer') return nearest(g.asteroids, ship, 260); // a grazer grazes the rocks around you
    return null;
  }
  // Keeps station beside you (or tries to: outrun it and it's gone).
  function follow(m, g, dt) {
    const s = g.ship, D = S().monsters.tame.followDistance + m.r, a = m.petSide + g.time * 0.15;
    const px = s.x + Math.cos(a) * D, py = s.y + Math.sin(a) * D;
    const wx = s.vx + (px - m.x) * 1.5, wy = s.vy + (py - m.y) * 1.5, w = Math.hypot(wx, wy);
    steerTo(m, Math.atan2(wy, wx), Math.min(w, m.speed * 1.4), dt);
  }
  N.monsterFollows = follow;
  // Each frame: is it still interested? Hunger and distance break the bond.
  function petCheck(g, m, dt) {
    const TM = S().monsters.tame;
    if (g.time - m.petFed > TM.hungerSeconds) { unbond(g, m, 'THE {name} HAS LOST INTEREST IN YOU.'); return; }
    m.petFar = dist(m, g.ship) > TM.loseDistance ? m.petFar + dt : 0;
    if (m.petFar > TM.loseSeconds) unbond(g, m, null); // left behind (out of sight, out of mind)
  }

  // A species with an appetite (creatures.js): the nearest thing it craves, floating free nearby.
  function craving(m, g) {
    const want = m.sp && m.sp.appetite;
    if (!want || m.angry || m.hidden || m.egg > 0) return null;
    const R = S().creatures.appetiteRange;
    if (want === 'pod') return nearest(g.pods, m, R, (p) => !p.dead);
    return nearest(g.pickups, m, R, (p) => p.kind === want && p.life > 0);
  }

  function chooseTarget(m, g) {
    const ship = g.ship;
    if (m.escortPrey) { if (valid(g, m.escortPrey)) return m.escortPrey; m.escortPrey = null; } // out for the ship you're escorting
    const food = lure(m, g);
    if (food) return food;
    if (m.pet) return guardTarget(m, g);
    if (m.sated > 0) return null; // full: it drifts and leaves you alone for now
    const crave = craving(m, g); // what it really wants, if it's floating nearby (unless you've made it angry)
    if (crave) { m.cravingT = crave; return crave; }
    if (m.angry && g.alive && dist(m, ship) < 1500) return ship;
    if (valid(g, m.revenge) && dist(m, m.revenge) < 1400) return m.revenge;
    // Anything that moves is prey: you, other ships, and monsters of a rival kind. The nearest wins,
    // but once it's picked something it sticks with it unless something else is much closer.
    const prey = (range) => {
      const cands = g.enemies.filter((e) => !e.dead && !e.parked);
      if (g.alive) cands.push(ship);
      for (const o of g.monsters) if (o !== m && huntable(m, o)) cands.push(o);
      let best = null, bd = range;
      for (const o of cands) { const d = dist(m, o); if (d < bd) { bd = d; best = o; } }
      const cur = m.target, cd = cur && cands.includes(cur) ? dist(m, cur) : Infinity;
      if (cd < range && (!best || bd > cd * 0.6)) best = cur;
      if (best && best.kind === 'monster' && best !== cur) announceFight(g, m, best);
      return best;
    };
    switch (m.temper) {
      case 'predator': return prey(m.sense);
      case 'territorial': return prey(300);
      case 'grazer': return nearest(g.asteroids, m, 800);
      case 'leviathan': {
        if (valid(g, m.prey)) return m.prey;
        return prey(500) || nearest(g.asteroids, m, 1200); // ships and rival monsters too, not only you
      }
    }
    return null;
  }

  // A fight between two monsters you can see gets a line in the log (once for each pair of kinds).
  function announceFight(g, a, b) {
    if (!onScreen(g, a) && !onScreen(g, b)) return;
    const key = 'fight:' + [a.name, b.name].sort().join('|');
    if (g.announced.has(key)) return;
    g.announced.add(key);
    g.say(`THE ${a.name.toUpperCase()} IS GOING AFTER THE ${b.name.toUpperCase()}!`, a.color);
  }

  function steerTo(m, angle, speed, dt) {
    const tvx = Math.cos(angle) * speed, tvy = Math.sin(angle) * speed;
    const dvx = tvx - m.vx, dvy = tvy - m.vy, d = Math.hypot(dvx, dvy), step = m.accel * dt;
    if (d > step) { m.vx += (dvx / d) * step; m.vy += (dvy / d) * step; } else { m.vx = tvx; m.vy = tvy; }
  }

  const onScreen = (g, o) => Math.abs(o.x - g.ship.x) < N.view.w / 2 + 120 && Math.abs(o.y - g.ship.y) < N.view.h / 2 + 120;

  // Something gets bitten (or stung, or zapped).
  function hit(g, m, t, dmg) {
    const K = N.combat;
    if (t === g.ship) K.hurtPlayer(g, dmg * S().monsters.damageScale, 'monster', m.name, m.type === 'mite'); // nibbles don't wreck upgrades
    else if (t.turret) { // a station
      N.damageStation(g, t, dmg, null);
      t.monsterThreat = m;
      if (!t.launched) {
        N.launchStation(g, t, false);
        for (const e of g.enemies) if (e.faction === t.faction && !e.parked) e.revenge = m;
      }
    } else if (t.kind === 'monster') N.damageMonster(g, t, dmg, m); // monster against monster: it'll bite back
    else if (t.faction) K.damageEnemy(g, t, dmg, m);
    else if (t.verts) K.breakAsteroid(g, t, m.vx, m.vy);
    m.biteAnim = 0.3;
    if (onScreen(g, m)) N.audio.bite(m.type === 'leviathan');
  }

  // ---------------- creatures from the parts kit ----------------
  // A kit creature's behaviour comes from its species card (sp.behaviors).
  function updateKit(m, g, dt) {
    const sp = m.sp, has = (b) => sp.behaviors.includes(b), s = g.ship;
    m.flash = Math.max(0, m.flash - dt);
    m.biteAnim = Math.max(0, m.biteAnim - dt);
    m.zapT = Math.max(0, m.zapT - dt);
    m.cool -= dt; m.think -= dt; m.fleeT -= dt; m.blinkT -= dt; m.eggT -= dt; m.chargeT -= dt;
    m.phase += dt;
    if (m.egg > 0) { // still an egg
      m.egg -= dt;
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.vx *= Math.exp(-dt); m.vy *= Math.exp(-dt);
      if (m.egg <= 0 && onScreen(g, m)) N.combat.explode(g, m.x, m.y, 10, m.color);
      return;
    }
    if (m.think <= 0) { m.think = 0.4 + Math.random() * 0.3; m.target = chooseTarget(m, g); }
    const t = valid(g, m.target) ? m.target : null;

    if (m.hidden) { // a mimic sits still, looking like a rock, until prey comes close
      m.x += m.vx * dt; m.y += m.vy * dt;
      const prey = (g.alive && dist(m, s) < 230) ? s : g.enemies.find((e) => !e.dead && dist(e, m) < 230);
      if (prey) {
        m.hidden = false;
        m.target = prey;
        const pack = m.group ? g.monsters.filter((o) => o.group === m.group && o.hidden) : [];
        for (const o of pack) { o.hidden = false; o.target = prey; } // the whole pack springs at once
        if (prey === s || onScreen(g, m)) { g.say(`THAT WASN'T A ROCK! THE ${m.name.toUpperCase()}!`, N.COLORS.red); N.audio.bite(false); }
      }
      return;
    }

    // Movement
    const d0 = t ? dist(m, t) : 0;
    if (m.pet) petCheck(g, m, dt);
    if (m.fleeT > 0) {
      steerTo(m, Math.atan2(m.y - s.y, m.x - s.x), m.speed * 1.2, dt);
    } else if (m.pet && !t) {
      follow(m, g, dt);
    } else if (t && t === m.cravingT) { // racing for something it craves
      const ux = (t.x - m.x) / Math.max(d0, 1), uy = (t.y - m.y) / Math.max(d0, 1);
      const sp = Math.min(m.speed * S().creatures.appetiteSpeed, Math.max(30, d0 * 3));
      steerTo(m, Math.atan2((t.vy || 0) + uy * sp, (t.vx || 0) + ux * sp), Math.hypot((t.vx || 0) + ux * sp, (t.vy || 0) + uy * sp), dt);
    } else if (!t) {
      const heading = Math.hypot(m.vx, m.vy) > 5 ? Math.atan2(m.vy, m.vx) : m.angle;
      steerTo(m, heading + m.wander * dt * 3, m.speed * 0.35, dt);
    } else if (has('orbit') && m.dash <= 0) { // circles its prey, now and then diving in to bite
      const a = Math.atan2(m.y - t.y, m.x - t.x), want = 180 + m.r;
      const radial = (d0 - want) / Math.max(d0, 1);
      const tx = -Math.sin(a) - Math.cos(a) * radial * 2, ty = Math.cos(a) - Math.sin(a) * radial * 2;
      steerTo(m, Math.atan2(ty, tx), m.speed, dt);
      if (m.chargeT <= 0) { m.dash = 1.4; m.chargeT = 4 + Math.random() * 3; }
    } else if (has('orbit')) { // the dive
      m.dash -= dt;
      const close = Math.min(m.speed * 1.4, Math.max(0, d0 - (t.r || 10) - m.r) * 3);
      const wx = (t.vx || 0) + ((t.x - m.x) / Math.max(d0, 1)) * close, wy = (t.vy || 0) + ((t.y - m.y) / Math.max(d0, 1)) * close;
      steerTo(m, Math.atan2(wy, wx), Math.hypot(wx, wy), dt);
      if (d0 < (t.r || 10) + m.r + 6 && m.cool <= 0) m.dash = 0; // bit it: back out to circling
    } else if (has('charge')) { // winds up, then lunges
      if (m.dash > 0) { m.dash -= dt; }
      else if (m.windup > 0) {
        m.windup -= dt;
        m.vx *= Math.exp(-3 * dt); m.vy *= Math.exp(-3 * dt);
        if (m.windup <= 0) {
          const a = Math.atan2(t.y - m.y, t.x - m.x);
          m.vx = Math.cos(a) * m.speed * 3; m.vy = Math.sin(a) * m.speed * 3; m.dash = 0.7; m.chargeT = 2.5;
        }
      } else if (m.chargeT <= 0 && d0 < 450) { m.windup = 0.6; }
      else steerTo(m, Math.atan2(t.y - m.y, t.x - m.x), m.speed * 0.6, dt);
    } else {
      const reach = (t.r || 10) + m.r;
      // It closes in fast, then eases up to match its prey and cling on, rather than ramming it away.
      const close = Math.min(has('spit') && d0 < 300 ? m.speed * 0.3 : m.speed, Math.max(0, d0 - reach) * 3);
      const ux = (t.x - m.x) / Math.max(d0, 1), uy = (t.y - m.y) / Math.max(d0, 1);
      const wx = (t.vx || 0) + ux * close, wy = (t.vy || 0) + uy * close;
      steerTo(m, Math.atan2(wy, wx), Math.min(Math.hypot(wx, wy), m.speed * 1.5), dt);
    }
    if (has('blink') && t && t !== s && m.blinkT <= 0 && d0 > 160) { // blinks to somewhere near its prey
      N.combat.explode(g, m.x, m.y, m.r, m.color);
      const a = Math.random() * Math.PI * 2;
      m.x = t.x + Math.cos(a) * (120 + m.r); m.y = t.y + Math.sin(a) * (120 + m.r);
      if (m.segments) for (const sg of m.segments) { sg.x = m.x; sg.y = m.y; }
      N.combat.explode(g, m.x, m.y, m.r, m.color);
      m.blinkT = 4 + Math.random() * 3;
    }
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (Math.hypot(m.vx, m.vy) > 5) m.angle = Math.atan2(m.vy, m.vx);
    if (m.segments) {
      let px = m.x, py = m.y;
      for (const sg of m.segments) {
        const dx = sg.x - px, dy = sg.y - py, dd = Math.hypot(dx, dy) || 1;
        sg.x = px + (dx / dd) * m.gap; sg.y = py + (dy / dd) * m.gap;
        px = sg.x; py = sg.y;
      }
    }

    // Eggs: now and then it leaves one behind, which hatches into a small one.
    if (has('eggs') && m.eggT <= 0 && !m.isSplit && g.monsters.length < S().monsters.max) {
      m.eggT = 8 + Math.random() * 6;
      for (const h of N.spawnSpecies(g, sp, m.x, m.y, m.vx * 0.2, m.vy * 0.2, { count: 1, scale: 0.45, egg: 6, hatchling: true, isSplit: true })) g.monsters.push(h);
    }

    // Attacks
    if (!t || m.fleeT > 0) return;
    const d = dist(m, t), touch = (t.r || 10) + m.r + 6; // measured after moving: prey that moved first is still in reach
    if (t.bait) { eat(g, m, t, d); return; }
    if (t === m.cravingT) { gobble(g, m, t, d); return; }
    if (m.temper === 'grazer' && t.verts) {
      if (d < m.r + t.r * 0.8) { t.dead = true; m.hp = Math.min(m.maxHp, m.hp + 15); N.combat.explode(g, t.x, t.y, t.r * 0.6, m.color); }
      return;
    }
    if (has('pull') && d < 320 && d > touch + 10) { // drags its prey in (until it's close enough to bite)
      const a = 160 * dt, ux = (m.x - t.x) / Math.max(d, 1), uy = (m.y - t.y) / Math.max(d, 1);
      if (t.vx !== undefined) { t.vx += ux * a; t.vy += uy * a; }
    }
    if (has('spit') && d < 450 && d > touch + 20 && m.cool <= 0) { // spits blobs (up close, it bites)
      m.cool = 1.8;
      const a = Math.atan2(t.y + (t.vy || 0) * d / 300 - m.y, t.x + (t.vx || 0) * d / 300 - m.x);
      for (const da of (m.r > 18 ? [-0.12, 0, 0.12] : [0])) {
        g.bullets.push({
          x: m.x + Math.cos(a + da) * m.r, y: m.y + Math.sin(a + da) * m.r,
          bvx: m.vx + Math.cos(a + da) * 300, bvy: m.vy + Math.sin(a + da) * 300, vx: 0, vy: 0,
          life: 1.7, age: 0, owner: 'monster', shooter: m, shooterName: m.name,
          hitsPlayer: t === s, damage: m.bite * 0.8, proj: 'bolt', r: 4, pierce: 0, color: m.color,
          look: { shape: 'blob', color: m.color, size: 3 },
        });
      }
      if (onScreen(g, m)) N.audio.bite(false);
      return;
    }
    if (m.zap && d < m.zap.range && m.cool <= 0) {
      m.zapT = 0.18; m.zapTo = { x: t.x, y: t.y }; m.cool = m.zap.cool;
      hit(g, m, t, m.zap.damage);
      if (onScreen(g, m)) N.audio.zap();
    } else if (d < touch && m.cool <= 0) {
      m.cool = m.biteCool;
      hit(g, m, t, m.dash > 0 ? m.bite * 2 : m.bite); // a charging bite hits twice as hard
      if (m.dash > 0 && has('charge')) { m.dash = 0; m.vx = (t.vx || 0) - (m.vx - (t.vx || 0)) * 0.2; m.vy = (t.vy || 0) - (m.vy - (t.vy || 0)) * 0.2; } // the lunge ends on impact
    }
  }

  // A creature reaches what it craves and gulps it down (a canister, or a whole cargo pod). The first time you see
  // a species do it, the log says so: that's how you learn what it's after.
  function gobble(g, m, t, d) {
    if (d > m.r + (t.r || 10) + 6) return;
    if (t.contents) t.dead = true; else t.life = 0;
    m.cravingT = null;
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.15);
    m.sated = 4; // a moment to savour it
    m.biteAnim = 0.3;
    m.think = 0;
    if (onScreen(g, m)) {
      N.combat.explode(g, t.x, t.y, 8, m.color);
      N.audio.bite(false);
      const key = 'ate:' + m.sp.id, what = t.contents ? 'A CARGO POD' : 'THE ' + N.KIND[t.kind].label;
      if (!g.announced.has(key)) { g.announced.add(key); g.say(`THE ${m.name.toUpperCase()} ATE ${what}!`, m.color); }
    }
  }

  // A monster reaches the food you dumped and gulps it down.
  function eat(g, m, t, d) {
    if (d > m.r + (t.r || 9) + 6) return;
    t.life = 0;
    if (t.bait && tameable(m)) { // your food: it's starting to connect you with meals
      m.feeds = (m.feeds || 0) + 1;
      const TM = S().monsters.tame;
      if (m.pet) m.petFed = g.time;
      else if (g.alive && g.rng.chance(Math.min(TM.maxChance, TM.chancePerMeal * m.feeds))) bond(g, m);
    }
    m.sated = S().monsters.baitFullSeconds;
    m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1);
    m.biteAnim = 0.3;
    m.think = 0; // look around for more right away
    if (onScreen(g, m)) { N.combat.explode(g, t.x, t.y, 8, m.color); N.audio.bite(false); }
  }

  N.updateMonsters = function (g, dt) {
    for (const m of g.monsters) if (m.sated > 0) m.sated -= dt;
    for (const m of g.monsters) {
      if (m.dead) continue;
      if (m.type === 'kit') { updateKit(m, g, dt); continue; }
      m.flash = Math.max(0, m.flash - dt);
      m.biteAnim = Math.max(0, m.biteAnim - dt);
      m.zapT = Math.max(0, m.zapT - dt);
      m.cool -= dt;
      m.think -= dt;
      m.fleeT -= dt;
      m.phase += dt;
      if (m.think <= 0) { m.think = 0.4 + Math.random() * 0.3; m.target = chooseTarget(m, g); }
      const t = valid(g, m.target) ? m.target : null;

      // Movement
      if (m.pet) petCheck(g, m, dt);
      if (m.fleeT > 0) {
        steerTo(m, Math.atan2(m.y - g.ship.y, m.x - g.ship.x), m.speed * 1.2, dt);
      } else if (m.pet && !t) {
        follow(m, g, dt);
      } else if (m.type === 'mite') {
        // Flocking: stay together, don't crowd, go for the prey.
        let cx = 0, cy = 0, n = 0, sx = 0, sy = 0;
        for (const o of g.monsters) {
          if (o === m || o.group !== m.group || o.dead) continue;
          const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy);
          if (d > 160) continue;
          cx += o.x; cy += o.y; n++;
          if (d < 18 && d > 0) { sx -= dx / d; sy -= dy / d; }
        }
        let ax = 0, ay = 0;
        if (n) { ax += (cx / n - m.x) * 0.02; ay += (cy / n - m.y) * 0.02; }
        ax += sx * 2; ay += sy * 2;
        if (t) { const a = Math.atan2(t.y - m.y, t.x - m.x); ax += Math.cos(a) * 2; ay += Math.sin(a) * 2; }
        else { ax += Math.cos(m.phase * 0.7 + m.wander * 5) * 0.6; ay += Math.sin(m.phase * 0.7 + m.wander * 5) * 0.6; }
        steerTo(m, Math.atan2(ay, ax), m.speed, dt);
      } else if (t) {
        let a = Math.atan2(t.y - m.y, t.x - m.x);
        if (m.type === 'serpent') a += Math.sin(m.phase * 3) * 0.5; // it slithers
        const reach = (t.r || 10) + m.r;
        const sp = m.type === 'jelly' && m.zap && dist(m, t) < m.zap.range * 0.8 ? m.speed * 0.3 : m.speed;
        steerTo(m, a, dist(m, t) < reach * 0.8 ? 0 : sp, dt);
      } else {
        const heading = Math.hypot(m.vx, m.vy) > 5 ? Math.atan2(m.vy, m.vx) : m.angle;
        steerTo(m, heading + m.wander * dt * 3, m.speed * 0.4, dt);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.hypot(m.vx, m.vy) > 5) m.angle = Math.atan2(m.vy, m.vx);

      // A serpent's body follows its head.
      if (m.segments) {
        let px = m.x, py = m.y;
        for (const sgm of m.segments) {
          const dx = sgm.x - px, dy = sgm.y - py, d = Math.hypot(dx, dy) || 1;
          sgm.x = px + (dx / d) * m.gap;
          sgm.y = py + (dy / d) * m.gap;
          px = sgm.x; py = sgm.y;
        }
      }

      // Leviathans smash rocks in their way.
      if (m.type === 'leviathan') {
        for (const a of g.asteroids) if (!a.dead && dist(a, m) < m.r + a.r * 0.7) N.combat.breakAsteroid(g, a, m.vx, m.vy);
      }

      // Attacks
      if (!t || m.fleeT > 0) continue;
      const d = dist(m, t);
      if (t.bait) { eat(g, m, t, d); continue; }
      if (m.temper === 'grazer' && t.verts) { // it eats the rock
        if (d < m.r + t.r * 0.8) {
          t.dead = true;
          m.hp = Math.min(m.maxHp, m.hp + 20);
          N.combat.explode(g, t.x, t.y, t.r * 0.6, m.color);
        }
        continue;
      }
      if (m.zap && d < m.zap.range && m.cool <= 0) {
        m.zapT = 0.18;
        m.zapTo = { x: t.x, y: t.y };
        m.cool = m.zap.cool;
        hit(g, m, t, m.zap.damage);
        if (onScreen(g, m)) N.audio.zap();
      } else if (d < (t.r || 10) + m.r + 4 && m.cool <= 0) {
        m.cool = m.biteCool;
        hit(g, m, t, m.bite);
      }
    }
  };

  // ---------------- getting hurt ----------------
  // attacker: 'player', a ship, a station, or null.
  N.damageMonster = function (g, m, dmg, attacker) {
    if (m.dead) return;
    if (m.sp && m.sp.behaviors.includes('armored')) dmg *= 0.5; // armour plates
    if (m.hidden) m.hidden = false; // shooting a 'rock' wakes it
    m.hp -= dmg;
    m.flash = 0.08;
    if (attacker === 'player' && m.pet) { // you shot your own guardian: it turns on you, or (if it's timid) bolts
      unbond(g, m, m.temper === 'grazer' ? 'THE {name} FLEES FROM YOU.' : 'THE {name} TURNS ON YOU!');
      m.feeds = 0;
    }
    if (attacker === 'player') {
      m.lured = false; m.sated = 0; // shoot it while it's eating and it forgets the food
      N.voices.monster(g, m, 'hurt');
      if (m.temper === 'grazer' && (g.rng.chance(0.5) || m.feeds === 0)) m.fleeT = 6;
      else if (m.temper !== 'leviathan' || !valid(g, m.prey)) m.angry = true;
      if (m.group) for (const o of g.monsters) if (o.group === m.group) o.angry = true;
    } else if (attacker && typeof attacker === 'object') {
      m.revenge = attacker;
      if (m.temper === 'leviathan' && attacker.turret) m.prey = attacker;
    }
    if (m.hp <= 0) killMonster(g, m, attacker);
  };

  function killMonster(g, m, killer) {
    const K = N.combat, R = S().rareEarths;
    m.dead = true;
    N.missions.onKill(g, m, killer); // one for a job?
    const big = m.type === 'leviathan';
    if (!N.atomizing) for (let i = 0; i < (big ? 6 : 1); i++) { // (a big missile leaves no body to burst)
      const a = Math.random() * Math.PI * 2, d = Math.random() * m.r * 0.6;
      K.explode(g, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, big ? 80 : m.r * 2, m.color);
    }
    if (m.segments && !N.atomizing) for (const sgm of m.segments) K.explode(g, sgm.x, sgm.y, sgm.r * 1.5, m.color);
    if (!N.atomizing) { N.audio.boom(big ? 0 : 2); if (big) N.audio.death(); }
    if (killer === 'player') {
      g.stats.monsters = (g.stats.monsters || 0) + 1;
      N.scoreMonsterKill(g, m);
      const X = S().strangeness;
      N.addStrange(g, m.type === 'leviathan' ? X.perLeviathan : m.type === 'mite' ? X.perMonsterKill / 4 : X.perMonsterKill);
      if (m.type !== 'mite' || !g.monsters.some((o) => o.group === m.group && !o.dead)) {
        g.say(m.type === 'mite' ? `WIPED OUT THE ${m.name.toUpperCase()}` : `KILLED THE ${m.name.toUpperCase()}`, big ? N.COLORS.gold : N.COLORS.green);
      }
      // A station it was attacking (or lurking near) is grateful.
      const st = (valid(g, m.prey) && m.prey) || g.stations.find((s) => !s.gone && dist(s, m) < s.r + 400);
      if (st && m.type !== 'mite') {
        st.faction.rep = Math.min(S().factions.repMax, st.faction.rep + S().monsters.stationThanks * (big ? 3 : 1));
        g.say(`THE ${st.faction.name.toUpperCase()} ARE GRATEFUL`, N.COLORS.green);
      }
    } else if (big && onScreen(g, m)) {
      g.say(`THE ${m.name.toUpperCase()} IS DEAD`, N.COLORS.gold);
    }
    if (N.atomizing) return; // atomized: nothing left to eat, nothing left to split
    // What it leaves behind: meat, water from jellies, rare earths from rock-eaters.
    const drop = (kind, bars) => K.spawnPickup(g, m.x + g.rng.range(-m.r, m.r), m.y + g.rng.range(-m.r, m.r), m.vx, m.vy, kind, K.barsOf(kind, bars), true);
    const earth = (n) => { for (let i = 0; i < n; i++) K.spawnPickup(g, m.x + g.rng.range(-m.r, m.r), m.y + g.rng.range(-m.r, m.r), m.vx, m.vy, N.weighted(g.rng, R.weights), g.rng.int(R.amount[0], R.amount[1] + 2), true); };
    if (m.type === 'kit') {
      // It splits into smaller copies when it dies.
      if (m.sp.behaviors.includes('split') && !m.isSplit && m.r > 9) {
        for (const c of N.spawnSpecies(g, m.sp, m.x, m.y, m.vx, m.vy, { count: g.rng.int(2, 3), scale: 0.55, isSplit: true, hatchling: true })) {
          const a = g.rng.range(0, Math.PI * 2);
          c.vx += Math.cos(a) * 90; c.vy += Math.sin(a) * 90; c.angry = m.angry || killer === 'player';
          g.monsters.push(c);
        }
        if (onScreen(g, m)) g.say(`THE ${m.name.toUpperCase()} SPLIT APART!`, m.color);
      }
      if (m.egg <= 0 || m.egg === undefined) {
        if (m.r < 14) { if (g.rng.chance(0.3)) drop('food', 1); }
        else { drop('food', Math.min(5, Math.round(m.r / 8))); if (g.rng.chance(m.r > 25 ? 0.5 : 0.2)) earth(m.r > 30 ? 2 : 1); }
      }
      return;
    }
    if (m.type === 'mite') { if (g.rng.chance(0.2)) drop('food', 1); }
    else if (m.type === 'serpent') { drop('food', g.rng.int(2, 4)); if (g.rng.chance(0.3)) earth(1); }
    else if (m.type === 'jelly') { drop('water', g.rng.int(3, 5)); if (g.rng.chance(0.2)) earth(1); }
    else { drop('food', 6); drop('food', 5); drop('water', 6); earth(g.rng.int(6, 10)); }
  }

  // First sighting.
  N.announceMonster = function (g, m) {
    g.monsterSeen = g.monsterSeen || new Set();
    if (m.type === 'kit') {
      if (m.egg > 0 || m.hidden) return;
      const key = m.group || m;
      if (g.monsterSeen.has(key)) return;
      g.monsterSeen.add(key);
      if (!m.sp.seen) { // a species you've never met
        m.sp.seen = true;
        g.say(`UNKNOWN LIFEFORM: THE ${m.name.toUpperCase()}`, m.color);
        if (m.sp.lore) g.log.push({ t: g.time, text: `   ${m.sp.lore}`, color: N.COLORS.dim }); // a field note in the ship's log
      } else g.say(`CONTACT: THE ${m.name.toUpperCase()}${m.group ? ' (A PACK)' : ''}`, m.color);
      return;
    }
    const key = m.group || m;
    if (g.monsterSeen.has(key)) return;
    g.monsterSeen.add(key);
    if (m.type === 'mite') g.say(`CONTACT: A SWARM OF ${m.name.toUpperCase()}!`, m.color);
    else if (m.type === 'leviathan') {
      g.say(`!!! LEVIATHAN: THE ${m.name.toUpperCase()} !!!`, N.COLORS.red);
      N.audio.roar();
    } else g.say(`CONTACT: ${/^[AEIOU]/.test(m.name) ? 'AN' : 'A'} ${m.name.toUpperCase()}${m.temper === 'grazer' ? ' (GRAZING)' : m.temper === 'territorial' ? ' (TERRITORIAL)' : ''}`, m.color);
  };
})(window.NWH);
