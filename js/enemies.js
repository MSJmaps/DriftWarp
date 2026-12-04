// Factions and their ships.
//
// Every ship belongs to a faction: a family with one colour, one hull style, one signature gun, a job
// (mining ice, mining ore, trading, patrolling, scavenging or raiding), a temperament, wars with other
// factions, and a standing with you. Factions are remembered for the whole run, so you get to know them.
(function (N) {
  const S = () => window.SETTINGS;

  const SYL = ['kra', 'vel', 'zor', 'thi', 'mun', 'ax', 'qua', 'rel', 'don', 'ish', 'gor', 'pex',
    'lum', 'vor', 'sa', 'tek', 'ul', 'bri', 'nos', 'kai', 'dra', 'em', 'yth', 'oro'];
  const ACT = {
    hunt:     { label: 'RAIDERS',      names: ['Raiders', 'Reavers', 'Brood', 'Marauders'], ships: ['Wasp', 'Corsair', 'Razor', 'Hornet'] },
    mineIce:  { label: 'ICE MINERS',   names: ['Ice Guild', 'Frost Combine', 'Comet Clans'], ships: ['Ice Cutter', 'Harvester', 'Driller'] },
    mineRock: { label: 'ORE MINERS',   names: ['Ore Combine', 'Rock Clans', 'Drill Union'], ships: ['Rockbiter', 'Ore Hauler', 'Driller'] },
    trade:    { label: 'TRADERS',      names: ['Trade Compact', 'Merchant Guild', 'Free Haulers'], ships: ['Freighter', 'Barge', 'Hauler'] },
    patrol:   { label: 'PATROL FLEET', names: ['Patrol', 'Watch', 'Free Fleet', 'Wardens'], ships: ['Lancer', 'Warden', 'Picket'] },
    scavenge: { label: 'SCAVENGERS',   names: ['Salvagers', 'Scrap Clans', 'Gleaners'], ships: ['Gleaner', 'Scrapper', 'Picker'] },
  };
  // Clearly different colours, none too close to the white rocks, blue ice or green ship display.
  const COLORS = ['#ff5577', '#ff66dd', '#66ffcc', '#ffaa44', '#aa88ff', '#ffee55', '#6688ff', '#c0ff40'];
  const SIZE_BIAS = { // weights for small, medium, large ships
    hunt: [3, 2, 0.3], mineIce: [2, 2, 0.5], mineRock: [2, 2, 0.5], trade: [0, 1, 3], patrol: [1, 3, 0.5], scavenge: [3, 1, 0],
  };

  N.ACTIVITY_LABEL = (a) => ACT[a].label;

  function word(rng) {
    let w = '';
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) w += SYL[rng.int(0, SYL.length - 1)];
    return w.charAt(0).toUpperCase() + w.slice(1);
  }
  const pick = (rng, arr) => arr[rng.int(0, arr.length - 1)];

  // ---------------- factions ----------------
  N.makeFaction = function (g, hostile, forceTemper) {
    const F = S().factions, rng = g.rng;
    const temper = forceTemper || (hostile ? 'hostile' : (rng.chance(F.timidChance) ? 'timid' : 'wary'));
    const activity = hostile ? 'hunt' : N.weighted(rng, F.activityWeights);
    const used = new Set(g.factions.map((f) => f.color));
    const free = COLORS.filter((c) => !used.has(c));
    const short = word(rng);
    const f = {
      id: 'f' + Math.floor(rng() * 1e9),
      short,
      name: `${short} ${pick(rng, ACT[activity].names)}`,
      color: free.length ? pick(rng, free) : pick(rng, COLORS),
      hullSeed: Math.floor(rng() * 1e9),
      activity, temper,
      rep: temper === 'hostile' ? -60 : temper === 'timid' ? 10 : 0,
      wars: [],
      weapon: N.makeWeapon(rng),
      seen: false,
    };
    for (const o of g.factions) {
      if (o.retired) continue;
      if (rng.chance(F.warChance)) { f.wars.push(o.id); o.wars.push(f.id); }
    }
    g.factions.push(f);
    return f;
  };

  N.declareWar = function (a, b) {
    if (!a.wars.includes(b.id)) a.wars.push(b.id);
    if (!b.wars.includes(a.id)) b.wars.push(a.id);
  };

  N.atWar = (a, b) => !!a && !!b && a.wars.includes(b.id);

  // A faction for the next encounter: usually one you've met, sometimes a new one.
  N.pickFaction = function (g, hostile) {
    const F = S().factions;
    const active = g.factions.filter((f) => !f.retired);
    const pool = active.filter((f) => (f.temper === 'hostile') === !!hostile);
    if (!pool.length || (active.length < F.max && g.rng.chance(F.newFactionChance))) return N.makeFaction(g, hostile);
    // Factions you haven't met yet turn up sooner, so new arrivals show themselves.
    const weights = {};
    pool.forEach((f, i) => { weights[i] = f.seen ? 1 : 3; });
    return pool[Number(N.weighted(g.rng, weights))];
  };

  // Strange space: the further you go, the less you recognise. Some factions vanish, new ones appear.
  N.shuffleFactions = function (g) {
    const n = S().factions.swapOnStrangeness;
    const active = g.factions.filter((f) => !f.retired);
    const gone = [];
    for (let i = 0; i < n && active.length > 1; i++) {
      const f = active.splice(g.rng.int(0, active.length - 1), 1)[0];
      f.retired = true;
      gone.push(f);
    }
    for (let i = 0; i < n; i++) N.makeFaction(g, g.rng.chance(0.15));
    const known = gone.filter((f) => f.seen).map((f) => 'THE ' + f.name.toUpperCase());
    g.say(known.length ? `SENSORS: NO SIGN OF ${known.join(' OR ')} OUT HERE. UNFAMILIAR SIGNALS ON LONG RANGE.`
      : 'SENSORS: UNFAMILIAR SIGNALS ON LONG RANGE.', '#c77dff');
  };

  // N.hated: the warp dropped you in a pocket where everyone is hostile to you (your wingmen still aren't).
  N.hostileToPlayer = (e) => (N.hated && !e.wingman) || e.angry || e.faction.rep <= S().factions.hostileBelow;

  N.attitude = function (f) {
    if (N.hated || f.rep <= S().factions.hostileBelow) return { word: 'HOSTILE', color: N.COLORS.red };
    if (f.rep >= 70) return { word: 'ALLIED', color: N.COLORS.gold };
    if (f.rep >= 30) return { word: 'FRIENDLY', color: N.COLORS.green };
    if (f.temper === 'timid') return { word: 'SKITTISH', color: N.COLORS.amber };
    return { word: 'NEUTRAL', color: N.COLORS.amber };
  };

  // ---------------- ships ----------------
  // A hull outline drawn down one side and mirrored, nose pointing along +x.
  // Seeded by the faction, so every ship of a faction (and size) shares the same look.
  function makeHull(rng, r) {
    const n = rng.int(3, 6), half = [];
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const x = r * (1 - 2 * t) + rng.range(-0.12, 0.12) * r;
      const y = r * rng.range(0.25, 1.0) * (0.45 + 0.55 * Math.sin(Math.PI * t));
      half.push([x, y]);
    }
    if (rng.chance(0.4)) {
      const i = rng.int(0, half.length - 1);
      half[i] = [half[i][0] - r * 0.3, half[i][1] * 1.5];
    }
    const tailX = -r * rng.range(0.6, 1.0);
    const pts = [[r * rng.range(0.9, 1.25), 0]];
    for (const [x, y] of half) pts.push([x, -y]);
    if (rng.chance(0.5)) {
      const w = r * rng.range(0.15, 0.4);
      pts.push([tailX, -w], [tailX + r * rng.range(0.15, 0.35), 0], [tailX, w]);
    } else {
      pts.push([tailX, 0]);
    }
    for (let i = half.length - 1; i >= 0; i--) pts.push([half[i][0], half[i][1]]);
    const details = [];
    if (rng.chance(0.7)) details.push([[r * 0.5, 0], [-r * 0.3, 0]]);
    if (rng.chance(0.5)) {
      const cx = r * rng.range(0.1, 0.45), cw = r * 0.15;
      details.push([[cx + cw, 0], [cx, -cw], [cx - cw, 0], [cx, cw], [cx + cw, 0]]);
    }
    return { pts, details };
  }

  N.makeHull = makeHull;

  N.makeShipOf = function (g, f, x, y, size, group) {
    const E = S().enemies, rng = g.rng;
    if (size === undefined) {
      const b = SIZE_BIAS[f.activity];
      size = Number(N.weighted(rng, { 0: b[0], 1: b[1], 2: b[2] }));
    }
    const r = [12, 19, 30][size];
    const hull = makeHull(N.makeRng(f.hullSeed + size * 7919), r);
    const hp = E.hp[size] * (f.activity === 'trade' ? 1.6 : 1);
    return {
      x, y, vx: 0, vy: 0,
      angle: rng.range(0, Math.PI * 2),
      r, size, faction: f, group: group || ('g' + Math.floor(rng() * 1e9)),
      shape: hull.pts, details: hull.details,
      color: f.color,
      name: `${f.short} ${pick(rng, ACT[f.activity].ships)}`,
      hp, maxHp: hp,
      weapon: f.weapon,
      cooldown: rng.range(0.5, 1.5),
      turn: [3.2, 2.2, 1.3][size] * rng.range(0.85, 1.15),
      accel: [260, 180, 90][size] * rng.range(0.85, 1.15),
      maxSpeed: [330, 250, 150][size] * rng.range(0.85, 1.15),
      preferRange: rng.range(240, 420),
      skill: rng.range(E.pilotSkill[0], E.pilotSkill[1]), // how well it dodges rocks
      bumpT: 0,
      wander: rng.range(-0.3, 0.3),
      target: null, think: 0, revenge: null, angry: false,
      fleeFrom: null, fleeT: 0, cargo: 0,
      loot: [], // everything it has grabbed; it all comes back out if the ship is destroyed
      greedy: rng.chance((S().factions.greed[f.activity] || 0.3) * (f.temper === 'timid' ? 0.7 : 1)),
      thrusting: false, flash: 0, seen: false,
    };
  };

  // ---------------- reactions ----------------
  // Called when a ship is hit. attacker is 'player' or another ship.
  N.onShipAttacked = function (g, e, attacker) {
    const F = S().factions, f = e.faction;
    if (e.parked && attacker === 'player') N.launchStation(g, e.parked, true); // the whole garrison comes out
    if (attacker === 'player') N.voices.ship(g, e, 'hurt'); // it cries out
    const mates = g.enemies.filter((o) => o.group === e.group && !o.dead);
    if (attacker === 'player') {
      f.foughtYou = true; // they won't take tribute from you now
      if (e.wingman) { // shooting your own wingman ends the deal
        e.wingman = false;
        e.raidTarget = null;
        g.say(`THE ${e.name.toUpperCase()}: "WHAT ARE YOU DOING?!"`, N.COLORS.red);
      }
      // Attacking someone who wasn't hostile to you or after you: your wingmen notice.
      if (!e.angry && f.rep > F.hostileBelow && e.target !== g.ship) N.wingmenWitness(g, e);
      if (!e.angry) {
        const wasHostile = f.rep <= F.hostileBelow;
        f.rep -= F.repPerHit;
        if (!wasHostile && f.rep <= F.hostileBelow) g.say(`THE ${f.name.toUpperCase()} ARE NOW HOSTILE TO YOU`, N.COLORS.red);
      }
      for (const o of mates) {
        if (f.temper === 'timid') { o.fleeFrom = g.ship; o.fleeT = 8; }
        else {
          if (!o.angry && o === e) g.say(`THE ${e.name.toUpperCase()} IS FIGHTING BACK`, N.COLORS.red);
          o.angry = true;
          o.revenge = g.ship;
        }
      }
    } else if (attacker && typeof attacker === 'object' && attacker.faction !== f) {
      for (const o of mates) {
        if (f.temper === 'timid') { o.fleeFrom = attacker; o.fleeT = 6; }
        else o.revenge = attacker;
      }
    }
  };

  // Called when a ship is destroyed. killer is 'player', another ship, or null.
  N.onShipKilled = function (g, e, killer) {
    const F = S().factions, f = e.faction;
    if (killer === 'player') {
      f.foughtYou = true;
      const wasHostile = f.rep <= F.hostileBelow;
      f.rep -= F.repPerKill;
      if (!wasHostile && f.rep <= F.hostileBelow) g.say(`THE ${f.name.toUpperCase()} ARE NOW HOSTILE TO YOU`, N.COLORS.red);
      const thanked = new Set();
      // Whose fight was this? Ships it was attacking, or that were fighting it, are grateful for the help.
      const helped = g.enemies.filter((o) => !o.dead && o !== e && o.faction !== f &&
        (e.target === o || e.revenge === o || o.target === e || o.revenge === e));
      for (const o of helped) {
        if (!thanked.has(o.faction)) {
          thanked.add(o.faction);
          o.faction.rep = Math.min(F.repMax, o.faction.rep + F.repForRescue);
          g.say(`THE ${o.faction.name.toUpperCase()} ARE GRATEFUL FOR THE HELP`, N.COLORS.green);
        }
        if (!o.grateful && !o.wingman && !N.hostileToPlayer(o)) {
          o.grateful = true;
          o.wingRolled = false; // they'll think again about flying with you
          g.say(`THE ${o.name.toUpperCase()}: "THANKS, PILOT. HAIL US IF YOU WANT COMPANY."`, o.color);
        }
      }
      // Was it attacking a station? The station's people are grateful too.
      for (const st of g.stations) {
        if (st.gone || thanked.has(st.faction)) continue;
        const near = Math.hypot(st.x - e.x, st.y - e.y) < st.r + 450;
        if (st.turret.target === e || (near && (N.atWar(st.faction, f) || e.target === st))) {
          thanked.add(st.faction);
          st.faction.rep = Math.min(F.repMax, st.faction.rep + F.repForRescue);
          g.say(`THE ${st.faction.name.toUpperCase()} ARE GRATEFUL FOR THE HELP`, N.COLORS.green);
        }
      }
      for (const o of g.factions) { // the enemy of my enemy...
        if (o !== f && !thanked.has(o) && N.atWar(o, f)) o.rep = Math.min(F.repMax, o.rep + F.repForHelping);
      }
    }
  };

  // ---------------- the ship's mind ----------------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function alive(g, t) {
    if (!t) return false;
    if (t === g.ship) return g.alive;
    if (t.dead) return false;
    if (t.life !== undefined && t.life <= 0) return false;
    return true;
  }

  function nearest(list, e, range, test) {
    let best = null, bd = range;
    for (const o of list) {
      if (o === e || o.dead || (o.life !== undefined && o.life <= 0)) continue;
      if (test && !test(o)) continue;
      const d = dist(o, e);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function chooseTarget(e, g) {
    const E = S().enemies, F = S().factions, f = e.faction, ship = g.ship;
    if (e.escortPrey) { if (alive(g, e.escortPrey)) return e.escortPrey; e.escortPrey = null; } // out for the ship you're escorting
    // Hostile, but you've never fought them: something you dumped might be tribute. They go and get it.
    if (N.hostileToPlayer(e) && !f.foughtYou && !N.hated && !e.capital) {
      const gift = nearest(g.pickups, e, S().tribute.noticeRange, (p) => p.dumped);
      if (gift) return gift;
    }
    if (g.alive && N.hostileToPlayer(e) && dist(e, ship) < E.aggroRange) return ship;
    if (e.revenge !== ship && alive(g, e.revenge) && dist(e, e.revenge) < 1400) return e.revenge;
    const foe = nearest(g.enemies, e, F.warRange, (o) => N.atWar(f, o.faction));
    if (foe) {
      if (f.temper === 'timid') { e.fleeFrom = foe; e.fleeT = 3; return null; }
      return foe;
    }
    if (e.greedy) { // pods, canisters and dropped guns
      if (e.target && !e.target.faction && !e.target.verts && e.target !== ship && alive(g, e.target)) return e.target;
      const pod = nearest(g.pods, e, F.lootRange), can = nearest(g.pickups, e, F.lootRange, (p) => !p.noPickup && p.kind !== 'missile' && p.kind !== 'nova');
      const loot = pod && can ? (dist(pod, e) < dist(can, e) ? pod : can) : pod || can;
      if (loot) return loot;
    }
    switch (f.activity) {
      case 'mineIce':
        return nearest(g.pickups, e, 700, (p) => p.kind === 'water') ||
          nearest(g.asteroids, e, 900, (a) => a.kind === 'ice');
      case 'mineRock':
        return nearest(g.pickups, e, 700, (p) => p.kind !== 'water' && p.kind !== 'weapon' && p.kind !== 'missile' && p.kind !== 'nova') ||
          nearest(g.asteroids, e, 900, (a) => a.kind === 'rock');
      case 'scavenge':
        return nearest(g.pods, e, 900) || nearest(g.pickups, e, 900, (p) => p.kind !== 'missile' && p.kind !== 'nova');
      default:
        return null;
    }
  }

  // Turn toward a heading and push the velocity toward a target velocity, limited by the engine.
  function steer(e, moveAngle, speed, dt, faceAngle) {
    let diff = (faceAngle !== undefined ? faceAngle : moveAngle) - e.angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    e.angle += Math.max(-e.turn * dt, Math.min(e.turn * dt, diff));
    const tvx = Math.cos(moveAngle) * speed, tvy = Math.sin(moveAngle) * speed;
    // Like you, a ship pushes hardest with its main engine; nose and side thrusters are weaker.
    const dvx = tvx - e.vx, dvy = tvy - e.vy;
    const fx = Math.cos(e.angle), fy = Math.sin(e.angle);
    const fwd = dvx * fx + dvy * fy, side = dvx * -fy + dvy * fx;
    const fStep = e.accel * (fwd > 0 ? 1 : 0.6) * dt, sStep = e.accel * 0.6 * dt;
    const fa = Math.max(-fStep, Math.min(fStep, fwd)), sa = Math.max(-sStep, Math.min(sStep, side));
    e.vx += fx * fa - fy * sa;
    e.vy += fy * fa + fx * sa;
    e.thrusting = fa > 2;
    e.reversing = fa < -2;
    e.strafe = sa > 2 ? 1 : sa < -2 ? -1 : 0;
    return diff;
  }

  // Keep a distance from a target and shoot at it.
  function attack(e, t, g, dt, standOff, rateScale) {
    const E = S().enemies;
    const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy);
    const tvx0 = t.vx || 0, tvy0 = t.vy || 0;
    const lead = d / Math.max(e.weapon.speed, 1);
    const aim = Math.atan2(t.y + (tvy0 - e.vy) * lead - e.y, t.x + (tvx0 - e.vx) * lead - e.x);
    let move, speed;
    if (d > standOff + 80) { move = Math.atan2(dy, dx); speed = e.maxSpeed; }
    else if (d < standOff - 80) { move = Math.atan2(-dy, -dx); speed = e.maxSpeed * 0.6; }
    else { move = Math.atan2(dy, dx) + Math.PI / 2; speed = e.maxSpeed * 0.5; }
    const tvx = Math.cos(move) * speed + tvx0 * 0.8, tvy = Math.sin(move) * speed + tvy0 * 0.8;
    const diff = steer(e, Math.atan2(tvy, tvx), Math.min(Math.hypot(tvx, tvy), e.maxSpeed * 1.8), dt, aim);
    const range = e.weapon.speed * e.weapon.life * 0.9;
    if (Math.abs(diff) < 0.18 && d < range && e.cooldown <= 0) {
      const keep = e.angle;
      e.angle += (Math.random() - 0.5) * 2 * E.aimError;
      N.fireWeapon(g, e.weapon, e, 'ship', 1); // full damage; only hits on YOU are scaled down
      if (e.target === g.ship) N.voices.ship(g, e, 'attack'); // and shouts something at you
      e.angle = keep;
      e.cooldown = e.weapon.cooldown / (E.fireRateScale * rateScale);
      if (Math.abs(e.x - g.ship.x) < N.view.w && Math.abs(e.y - g.ship.y) < N.view.h) N.audio.shootWeapon(e.weapon, true);
    }
  }

  function cruise(e, dt) {
    const sp = Math.hypot(e.vx, e.vy);
    const heading = sp > 5 ? Math.atan2(e.vy, e.vx) : e.angle;
    const pace = e.faction.activity === 'patrol' ? 0.45 : e.faction.activity === 'trade' ? 0.5 : 0.35;
    steer(e, heading + e.wander * dt, e.maxSpeed * pace, dt);
  }

  // Look ahead along the flight path; if a rock is in the way, push sideways to miss it.
  // Better pilots push harder, so clumsy ones still crash in a crowded field.
  function dodge(e, g, dt) {
    const sp = Math.hypot(e.vx, e.vy);
    if (sp < 20) return;
    const ux = e.vx / sp, uy = e.vy / sp, look = 120 + sp * 0.8;
    let best = null, bestAhead = Infinity;
    for (const a of g.asteroids) {
      if (a.dead || a === e.target) continue;
      const rx = a.x - e.x, ry = a.y - e.y;
      const ahead = rx * ux + ry * uy;
      if (ahead < 0 || ahead > look || ahead > bestAhead) continue;
      const side = rx * -uy + ry * ux, clear = a.r + e.r + 15;
      if (Math.abs(side) > clear) continue;
      bestAhead = ahead;
      best = side;
    }
    if (best === null) return;
    const push = e.accel * 1.6 * e.skill * dt, dir = best > 0 ? -1 : 1;
    e.vx += -uy * dir * push;
    e.vy += ux * dir * push;
  }

  N.updateEnemy = function (e, g, dt) {
    if (e.parked) { // sitting at its station
      const st = e.parked;
      if (st.gone) { e.parked = null; return; }
      e.x = st.x + Math.cos(e.parkA) * e.parkR;
      e.y = st.y + Math.sin(e.parkA) * e.parkR;
      e.vx = st.vx; e.vy = st.vy;
      e.thrusting = false;
      e.flash = Math.max(0, e.flash - dt);
      e.cooldown -= dt;
      // Guard duty: shoot down rocks drifting at the station.
      const near = (a) => Math.hypot(a.x - st.x, a.y - st.y) < st.r + S().stations.threatRange + 40;
      const threat = nearest(g.monsters, e, 500, (m) => near(m) && !N.petTruce(g, m, st) && (m.type !== 'leviathan' || m.prey === st)) || nearest(g.asteroids, e, 500, near);
      const want = threat ? Math.atan2(threat.y - e.y, threat.x - e.x) : e.parkA;
      const diff = Math.atan2(Math.sin(want - e.angle), Math.cos(want - e.angle));
      e.angle += Math.max(-e.turn * dt, Math.min(e.turn * dt, diff));
      if (threat && Math.abs(diff) < 0.15 && e.cooldown <= 0) {
        e.target = threat;
        N.fireWeapon(g, e.weapon, e, 'ship', 1);
        if (threat === g.ship) N.voices.ship(g, e, 'attack');
        e.cooldown = e.weapon.cooldown / (S().enemies.fireRateScale * 0.8);
      }
      return;
    }
    e.flash = Math.max(0, e.flash - dt);
    e.cooldown -= dt;
    e.think -= dt;
    e.fleeT -= dt;
    e.bumpT -= dt;
    if (e.wingman) {
      e.wingT -= dt;
      const quit = e.wingT <= 0 ? 'SAYS GOODBYE AND HEADS OFF' : N.hostileToPlayer(e) ? 'BREAKS OFF: YOU MADE ENEMIES OF ITS PEOPLE' : null;
      if (quit) {
        e.wingman = false;
        g.say(`THE ${e.name.toUpperCase()} ${quit}`, N.COLORS.amber);
      }
    }
    if (e.think <= 0) {
      e.think = 0.4 + Math.random() * 0.2;
      e.target = e.wingman ? N.wingTarget(e, g) : e.courier ? null
        : e.reinforce && !e.angry && !e.revenge ? null // on its way to guard its station: no mining or salvage on the way
        : chooseTarget(e, g);
      // A wingman looks after itself first: badly hurt, it pulls back from the fight.
      if (e.wingman && e.target && e.hp < e.maxHp * 0.35) { e.fleeFrom = e.target; e.fleeT = 3; }
    }
    const t = alive(g, e.target) ? e.target : null;

    if (e.fleeT > 0 && alive(g, e.fleeFrom)) {
      steer(e, Math.atan2(e.y - e.fleeFrom.y, e.x - e.fleeFrom.x), e.maxSpeed, dt);
    } else if (e.courier && g.alive) { // a freighter with your prize from a job (missions.js): it comes alongside
      const s = g.ship, a = Math.atan2(e.y - s.y, e.x - s.x), px = s.x + Math.cos(a) * 150, py = s.y + Math.sin(a) * 150;
      const d = Math.hypot(px - e.x, py - e.y), k = Math.min(e.maxSpeed * 1.5, d * 1.5) / Math.max(d, 1);
      const tvx = s.vx + (px - e.x) * k, tvy = s.vy + (py - e.y) * k;
      steer(e, Math.atan2(tvy, tvx), Math.min(Math.hypot(tvx, tvy), e.maxSpeed * 3), dt);
    } else if (!t && e.wingman) { // fly in formation with you
      const spot = N.wingSpot(e, g), d = dist(e, spot);
      const tvx = g.ship.vx + ((spot.x - e.x) / Math.max(d, 1)) * Math.min(e.maxSpeed, d * 1.5);
      const tvy = g.ship.vy + ((spot.y - e.y) / Math.max(d, 1)) * Math.min(e.maxSpeed, d * 1.5);
      steer(e, Math.atan2(tvy, tvx), Math.min(Math.hypot(tvx, tvy), e.maxSpeed * 3), dt);
    } else if (!t && e.escortOf && !e.escortOf.dead) { // escort: keep station around its capital ship
      const b = e.escortOf, a = b.angle + Math.PI + ((e.escortSlot || 0) - 1.5) * 0.7, d0 = b.r + 90;
      const px = b.x + Math.cos(a) * d0, py = b.y + Math.sin(a) * d0, d = Math.hypot(px - e.x, py - e.y);
      const tvx = b.vx + ((px - e.x) / Math.max(d, 1)) * Math.min(e.maxSpeed, d), tvy = b.vy + ((py - e.y) / Math.max(d, 1)) * Math.min(e.maxSpeed, d);
      steer(e, Math.atan2(tvy, tvx), Math.min(Math.hypot(tvx, tvy), e.maxSpeed), dt);
    } else if (!t && e.reinforce && !e.reinforce.gone) { // flying in to take up a guard post at its station (stations.js)
      const st = e.reinforce, px = st.x + Math.cos(e.parkA) * e.parkR, py = st.y + Math.sin(e.parkA) * e.parkR;
      const d = Math.hypot(px - e.x, py - e.y);
      if (d < 30 && Math.hypot(e.vx - st.vx, e.vy - st.vy) < 80) { N.reinforcementArrived(g, st, e); return; }
      const k = Math.min(e.maxSpeed, d * 1.2) / Math.max(d, 1);
      const tvx = st.vx + (px - e.x) * k, tvy = st.vy + (py - e.y) * k;
      steer(e, Math.atan2(tvy, tvx), Math.hypot(tvx, tvy), dt);
    } else if (!t) {
      if (e.reinforce) e.reinforce = null; // its station is gone
      cruise(e, dt);
    } else if (t === g.ship || t.faction || t.kind === 'monster') { // fight it (monsters included)
      attack(e, t, g, dt, e.preferRange, e.wingman ? 2.5 : 1); // a hired wingman fights properly
    } else if (t.verts) { // an asteroid to mine
      attack(e, t, g, dt, 260, 0.7);
    } else if (!(t.contents || (t.kind && (N.KIND[t.kind] || t.kind === 'weapon' || t.kind === 'upgrade')))) {
      e.target = null; // not something it can pick up
      cruise(e, dt);
    } else { // a canister or pod to collect
      // If you're going for it too, it's a race.
      const race = g.alive && dist(g.ship, t) < 500;
      const a = Math.atan2(t.y - e.y, t.x - e.x);
      steer(e, a, Math.min(e.maxSpeed * (race ? 1 : 0.7), dist(e, t) * 1.5 + 40), dt);
      if (dist(e, t) < e.r + 14) {
        let what;
        if (t.contents) { t.dead = true; e.loot.push({ pod: t.contents }); what = 'A CARGO POD'; }
        else if (t.kind === 'weapon') { t.life = 0; e.loot.push({ weapon: t.weapon }); what = `THE ${t.weapon.name.toUpperCase()}`; }
        else if (t.kind === 'upgrade') { t.life = 0; e.loot.push({ upgrade: t.upgrade }); what = 'AN UPGRADE MODULE!'; }
        else { t.life = 0; e.loot.push({ kind: t.kind, amount: t.amount }); what = `${Math.round(t.amount)} ${N.KIND[t.kind].label}`; }
        e.cargo += 1;
        e.target = null;
        const tribute = t.dumped && t.kind && N.KIND[t.kind] && N.hostileToPlayer(e) && !e.faction.foughtYou && !N.hated;
        if (tribute) N.takeTribute(g, e, t);
        else if (Math.abs(e.x - g.ship.x) < N.view.w / 2 + 100 && Math.abs(e.y - g.ship.y) < N.view.h / 2 + 100) {
          g.say(`THE ${e.name.toUpperCase()} GRABBED ${what}`, N.COLORS.amber);
        }
      }
    }
    dodge(e, g, dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  };

  // ---------------- tribute ----------------
  // A hostile faction you've never fought can be bought off with what you dump (J). Each one wants a different
  // amount (worked out at station prices) and only really cares for one or two kinds of goods; anything else
  // counts for a fraction. Their ships collect it; once they have enough, they stop being hostile.
  const LIKES = ['food', 'water', 'fuel', 'ammo', 'earth'];
  const LIKE_WORD = { food: 'RATIONS', water: 'WATER', fuel: 'FUEL', ammo: 'AMMO', earth: 'RARE EARTHS' };
  function terms(g, f) {
    if (!f.tribute) {
      const T = S().tribute, rng = g.rng, likes = [];
      const n = rng.chance(0.5) ? 1 : 2;
      while (likes.length < n) { const k = LIKES[rng.int(0, LIKES.length - 1)]; if (!likes.includes(k)) likes.push(k); }
      f.tribute = { wants: Math.round(rng.range(T.wants[0], T.wants[1])), likes, got: 0 };
    }
    return f.tribute;
  }

  N.takeTribute = function (g, e, p) {
    const f = e.faction, T = S().tribute, F = S().factions, deal = terms(g, f);
    const cat = N.KIND[p.kind].element ? 'earth' : p.kind;
    const liked = deal.likes.includes(cat);
    deal.got += p.amount * S().trade.base[p.kind] * (liked ? 1 : T.otherWorth);
    const who = `THE ${f.name.toUpperCase()}`, what = N.KIND[p.kind].label;
    if (deal.got >= deal.wants) {
      f.rep = Math.max(f.rep, F.hostileBelow + T.repAfter);
      f.tributePaid = true;
      for (const o of g.enemies) if (o.faction === f) { o.angry = false; if (o.revenge === g.ship) o.revenge = null; if (o.target === g.ship) o.target = null; }
      g.say(`${who} ACCEPT YOUR TRIBUTE. THEY'LL LEAVE YOU BE.`, N.COLORS.green);
      N.audio.upgradeChime();
    } else if (liked) {
      g.say(`${who} TAKE YOUR ${what}. ${deal.got >= deal.wants * 0.6 ? 'THEY WANT A LITTLE MORE.' : 'THEY WANT MORE.'}`, N.COLORS.amber);
    } else {
      g.say(`${who} TAKE YOUR ${what}, BUT THEY DON'T SEEM IMPRESSED.`, N.COLORS.amber);
    }
  };
  N.tributeLikes = (g, f) => terms(g, f).likes.map((k) => LIKE_WORD[k]); // for testing

  // The first time a group of ships comes into view.
  N.announce = function (g, e) {
    const f = e.faction;
    if (!f.seen) {
      f.seen = true;
      g.say(`NEW FACTION: THE ${f.name.toUpperCase()} (${ACT[f.activity].label})`, f.color);
    }
    g.announced = g.announced || new Set();
    if (g.announced.has(e.group)) return;
    g.announced.add(e.group);
    const att = N.hostileToPlayer(e) ? { word: 'HOSTILE', color: N.COLORS.red } : N.attitude(f);
    const giant = g.enemies.find((o) => o.group === e.group && o.capital);
    if (giant) g.say(`${giant.capital === 'carrier' ? 'CARRIER' : 'CAPITAL SHIP'} SIGHTED: THE ${giant.name.toUpperCase()} - ${att.word}`, att.color);
    else g.say(`CONTACT: ${e.name.toUpperCase()} - ${att.word}`, att.color);
  };
})(window.NWH);
