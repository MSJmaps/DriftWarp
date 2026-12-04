// Space stations and trading.
//
// A station belongs to a faction and has a few of its ships parked around it. If that faction is friendly
// enough, fly in slowly and you can dock, sell what's in your hold, buy supplies and repair the hull.
// If the faction is hostile (raider bases, or anyone you've angered), docking is refused and the parked
// ships launch to attack you when you come close.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];
  const NAMES = {
    hunt: ['Den', 'Hideout', 'Raider Base', 'Nest'],
    other: ['Station', 'Outpost', 'Trade Hub', 'Depot', 'Anchorage'],
  };

  const GUN_NAMES = {
    lance: ['Lance Laser', 'Spinal Lance', 'Hellfire Lance', 'Ion Lance'],
    beam: ['Beam Cannon', 'Plasma Beam', 'Cutting Beam', 'Graviton Beam'],
    pulsar: ['Pulsar Battery', 'Nova Pulsar', 'Plasma Pulsar', 'Storm Pulsar'],
  };
  const GUN_COLORS = ['#ff3355', '#ff8800', '#33ccff', '#cc66ff', '#ffee33', '#66ffaa'];
  GUN_NAMES.rail = ['Rail Driver', 'Siege Driver', 'Mass Driver', 'Graviton Driver']; // big complexes only

  function makeTurret(rng, heavy) {
    const kind = heavy && rng.chance(heavy) ? 'rail' : ['lance', 'beam', 'pulsar'][rng.int(0, 2)];
    return {
      kind,
      name: pick(rng, GUN_NAMES[kind]),
      color: pick(rng, GUN_COLORS),
      angle: rng.range(0, Math.PI * 2),
      phase: 'idle', t: 0, cool: rng.range(0.5, 1.5), flash: 0, beamLen: 0,
      target: null,
    };
  }

  // ---------------- station complexes ----------------
  // In stranger space a station can be several modules joined together: one name, one dock, one hull shared
  // between them, a gun on every module and more ships parked around it. Bigger is rarer (see `complexes`).
  // Module layouts (offsets from the centre, and each module's radius), by size.
  const LAYOUTS = {
    1: [[0, 0, 75]],
    2: [[-100, 0, 70], [100, 0, 70]],
    3: [-90, 30, 150].map((d) => { const a = d * Math.PI / 180; return [Math.cos(a) * 125, Math.sin(a) * 125, 66]; }),
    4: [[0, 0, 75], ...[0, 120, 240].map((d) => { const a = d * Math.PI / 180; return [Math.cos(a) * 190, Math.sin(a) * 190, 62]; })],
    5: [0, 72, 144, 216, 288].map((d) => { const a = d * Math.PI / 180; return [Math.cos(a) * 230, Math.sin(a) * 230, 66]; }), // a ring
  };
  N.complexRadius = (size) => Math.max(...LAYOUTS[size].map(([x, y, r]) => Math.hypot(x, y) + r));
  // How big the next station is: depends on how strange space is here.
  N.stationSize = function (g) {
    const W = S().complexes.weights, w = W[Math.min(W.length - 1, N.strangeLevel(g))];
    return Number(N.weighted(g.rng, w));
  };
  // Where each module is right now (a lone station is its own single module).
  N.stationParts = function (st) {
    if (!st.parts) return [{ x: st.x, y: st.y, r: st.r }];
    const c = Math.cos(st.angle), s = Math.sin(st.angle);
    return st.parts.map((p) => ({ x: st.x + c * p.lx - s * p.ly, y: st.y + s * p.lx + c * p.ly, r: p.r, p }));
  };
  // Docking arms (the T-shapes with the blinking lights): where your ship docks, just off each crossbar.
  // A module's own spin is kept in the game (p.rot), so the arms are where you see them.
  N.stationPorts = function (st, shipR = 10) {
    const mods = st.parts ? N.stationParts(st).map((p) => ({ x: p.x, y: p.y, r: p.r, angle: st.angle + (p.p.rot || 0), arms: p.p.arms }))
      : [{ x: st.x, y: st.y, r: st.r, angle: st.angle, arms: st.arms }];
    const out = [];
    mods.forEach((m, k) => {
      for (let j = 0; j < m.arms; j++) {
        const a = m.angle + (j / m.arms) * Math.PI * 2 + 0.3, R = m.r + 18;
        out.push({ k, j, a, tipX: m.x + Math.cos(a) * R, tipY: m.y + Math.sin(a) * R,
          x: m.x + Math.cos(a) * (R + shipR + 4), y: m.y + Math.sin(a) * (R + shipR + 4) });
      }
    });
    return out;
  };

  // How far a point is from the nearest module's hull (negative: inside it).
  N.stationGap = (st, x, y) => Math.min(...N.stationParts(st).map((p) => Math.hypot(x - p.x, y - p.y) - p.r));

  // A faction that will deal with you (for a station the long-range sensors found): not raiders, not angry with you.
  function friendlyFaction(g) {
    const ok = (f) => f && !f.retired && f.temper !== 'hostile' && f.rep > S().factions.hostileBelow;
    for (let i = 0; i < 6; i++) { const f = N.pickFaction(g, false); if (ok(f)) return f; }
    const f = N.makeFaction(g, false);
    f.rep = Math.max(f.rep, 0);
    return f;
  }

  N.makeStation = function (g, x, y, size = 1, opts = {}) {
    const T = S().stations, rng = g.rng, CX = S().complexes, k = size - 1;
    const f = opts.friendly ? friendlyFaction(g) : N.pickFaction(g, rng.chance(T.hostileChance));
    const spread = () => rng.range(S().trade.priceSpread[0], S().trade.priceSpread[1]);
    const prices = { repair: spread(), upgrade: rng.range(0.8, 1.25), thruster: rng.range(0.8, 1.25) };
    for (const k in S().trade.base) prices[k] = rng.range(S().trade.priceSpread[0], S().trade.priceSpread[1]);
    // Rare earths (the user's design): each one is wanted here, not wanted, or normal. No other spread on top.
    const demand = {}, TR = S().trade;
    for (const k of ['Ce', 'Nd', 'Dy', 'Tb']) {
      const r = rng(), by = (c) => (typeof c === 'number' ? c : c[k]); // (per element; a single number still works)
      const wanted = by(TR.wantedChance), unwanted = by(TR.unwantedChance);
      if (r < wanted) { demand[k] = 'wanted'; prices[k] = rng.range(TR.wantedBoost[0], TR.wantedBoost[1]); }
      else if (r < wanted + unwanted) { // down on it: cheap, or not buying at all
        const cut = rng.range(TR.unwantedCut[0], TR.unwantedCut[1]);
        demand[k] = cut > TR.refuseBelow ? 'refused' : 'low';
        prices[k] = 1 - cut;
      }
      else prices[k] = rng.range(TR.normalSpread[0], TR.normalSpread[1]);
    }
    const st = {
      x, y,
      vx: rng.range(-8, 8), vy: rng.range(-8, 8),
      r: T.radius,
      angle: rng.range(0, Math.PI * 2),
      spin: rng.range(0.06, 0.15) * (rng.chance(0.5) ? 1 : -1),
      sides: rng.int(6, 10),
      arms: rng.int(3, 5),
      faction: f,
      name: `${f.short} ${pick(rng, f.activity === 'hunt' ? NAMES.hunt : NAMES.other)}`,
      prices,
      short: g.short, // what this area is short of (it costs more here)
      demand,         // rare earths: 'wanted' (pays more), 'low' (pays less) or 'refused' (won't buy); missing = normal
      earths: Object.fromEntries(['Ce', 'Nd', 'Dy', 'Tb'].map((k) => [k, // rare earths for sale: how much goes with how much they want it
        demand[k] === 'refused' ? rng.int(TR.earthStockRefused[0], TR.earthStockRefused[1])
          : demand[k] === 'low' ? rng.int(TR.earthStockLow[0], TR.earthStockLow[1])
          : Math.round(rng.int(TR.earthStock[k][0], TR.earthStock[k][1]) * (demand[k] === 'wanted' ? TR.earthStockShort : 1))])),
      market: { Ce: 1, Nd: 1, Dy: 1, Tb: 1 }, // how far your trading has moved each rare earth's price here
      seen: false, launched: false, angerT: -99, gone: false,
      stock: {}, // upgrade modules for sale
      siegeIn: rng.chance(T.siegeChance) ? rng.range(20, 60) : null, // 1 in 20 stations: a leviathan comes for it
      refit: rng.chance(S().trade.refitChance) ? pick(rng, Object.keys(N.REFITS)) : null, // a Pulse Blaster refit for sale
      shipForSale: rng.chance(S().shipyard.chance) ? N.makeShipForSale(rng) : null,    // now and then, a better ship
      capitalForSale: N.capitalAllowed() && rng.chance(S().flagship.shipyardChance)     // very rarely, a capital ship
        ? { design: N.makeCapitalDesign(rng), price: Math.round(rng.range(S().flagship.shipyardPrice[0], S().flagship.shipyardPrice[1]) / 1000) * 1000 } : null,
      twinPulse: rng.chance(S().twinPulse.chance),                                     // ...or Twin Pulse for your Pulse Blaster
      tractorBeam: rng.chance(S().tractorBeam.chance),                                 // ...or a tractor beam
      weaponMount: rng.chance(S().weaponMount.chance),                                 // ...or a Weapon Mount (one more hard point)
      generator: rng.chance(S().generator.chance),                                     // ...or a Generator (Pulse refills faster)
      repairDroid: rng.chance(S().repairDroid.chance),                                 // ...or a Repair Droid (the hull mends faster)
      modules: N.rollModules(rng, false),                                             // nanites or a refinery, now and then
      drones: N.rollDroneStock(rng, false),                                           // ...or some drones
      autoCannon: rng.chance(S().autocannon.chance),                                   // ...or an autocannon (only shown to ships with turrets)
      tradeIn: rng.range(S().shipyard.tradeIn[0], S().shipyard.tradeIn[1]),
      hp: T.hull * CX.hull[k], maxHp: T.hull * CX.hull[k], flash: 0,
      turret: makeTurret(rng, size >= CX.heavyGunsFrom ? CX.heavyGunChance : 0),
      target: null, angryAtPlayer: false,
      size, damageScale: CX.gunDamage[k],
    };
    if (size > 1) {
      st.r = N.complexRadius(size);
      st.spin *= CX.spin[k]; // the big ones turn slowly
      st.parts = LAYOUTS[size].map(([lx, ly, r]) => ({ lx, ly, r, sides: rng.int(6, 10), arms: rng.int(2, 4), spin: rng.range(-0.2, 0.2) }));
      // A gun on every module (the first is the station's own); the biggest carry rail drivers.
      st.mounts = st.parts.map((p, i) => ({
        x, y, vx: 0, vy: 0, r: p.r, faction: f, name: st.name, damageScale: st.damageScale,
        turret: i === 0 ? st.turret : makeTurret(rng, size >= CX.heavyGunsFrom ? CX.heavyGunChance : 0),
        target: null, angryAtPlayer: false, station: st,
      }));
      if (size >= 5 && N.capitalAllowed() && !st.capitalForSale) { // the great ring stations build capital ships
        st.capitalForSale = { design: N.makeCapitalDesign(rng), price: Math.round(rng.range(S().flagship.shipyardPrice[0], S().flagship.shipyardPrice[1]) / 1000) * 1000 };
      }
    }
    const stockN = Math.round(rng.int(S().trade.upgradeStock[0], S().trade.upgradeStock[1]) * CX.stock[k]);
    const stockW = { ...S().upgrades.weights }; delete stockW.cargo; // Cargo Expansion is always for sale anyway (buyUpgrade)
    for (let i = 0; i < stockN; i++) { const k = N.weighted(rng, stockW); st.stock[k] = (st.stock[k] || 0) + 1; }
    const PK = CX.parked[k], n = rng.int(PK[0], PK[1]), group = 'st' + Math.floor(rng() * 1e9);
    for (let i = 0; i < n; i++) {
      const e = N.makeShipOf(g, f, x, y, rng.chance(0.7 - k * 0.1) ? 0 : !k || rng.chance(0.75) ? 1 : 2, group); // bigger complexes, bigger ships
      e.parked = st; e.home = st;
      e.parkA = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
      e.parkR = st.r + 75 + e.r + rng.range(0, 20); // out of the way of ships coming in to dock
      e.seen = true; // the station is announced instead
      g.enemies.push(e);
    }
    return st;
  };

  // Reinforcements (the user's design): a station that has lost all its guard ships sits exposed for a minute or
  // two, then fresh ships of its faction fly in from elsewhere and take up guard posts around it (clear of the
  // docking arms). A lone station gets 3-4; a complex its usual garrison. Tuning: `stations.reinforce`.
  function sendReinforcements(g, st) {
    const R = S().stations.reinforce, rng = g.rng, f = st.faction, k = (st.size || 1) - 1;
    const range = k ? S().complexes.parked[k] : R.ships, n = rng.int(range[0], range[1]);
    const group = 'st' + Math.floor(rng() * 1e9), s = g.ship;
    // They come in from somewhere you can't see: try a few headings for one that's off screen.
    let from = rng.range(0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const fx = st.x + Math.cos(from) * R.fromDistance, fy = st.y + Math.sin(from) * R.fromDistance;
      if (Math.abs(fx - s.x) > N.view.w / 2 + 100 || Math.abs(fy - s.y) > N.view.h / 2 + 100) break;
      from += Math.PI / 4;
    }
    const a0 = rng.range(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const sx = st.x + Math.cos(from) * R.fromDistance + rng.range(-80, 80), sy = st.y + Math.sin(from) * R.fromDistance + rng.range(-80, 80);
      const e = N.makeShipOf(g, f, sx, sy, rng.chance(0.7 - k * 0.1) ? 0 : !k || rng.chance(0.75) ? 1 : 2, group);
      e.reinforce = st; e.home = st;
      e.parkA = a0 + (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
      e.parkR = st.r + 75 + e.r + rng.range(0, 20); // the same ring the first guards used, away from the docking arms
      e.vx = st.vx - Math.cos(from) * e.maxSpeed * 0.5; e.vy = st.vy - Math.sin(from) * e.maxSpeed * 0.5;
      e.angle = from + Math.PI;
      g.enemies.push(e);
    }
  }

  // A reinforcement has reached its post: it parks and stands guard like the first ones did.
  N.reinforcementArrived = function (g, st, e) {
    e.reinforce = null;
    e.seen = true;
    const d = Math.hypot(st.x - g.ship.x, st.y - g.ship.y), tell = !st.reinforceSaid && st.seen && d < N.view.w * 1.5;
    if (g.alive && N.stationAngry(g, st) && d < S().stations.alertRange) { // you're still hanging around: they come for you
      e.angry = true; e.revenge = g.ship; e.think = 0;
      if (tell) g.say(`SHIPS OF THE ${st.faction.name.toUpperCase()} ARRIVE AT THE ${st.name.toUpperCase()}, AND THEY'RE COMING FOR YOU!`, N.COLORS.red);
    } else {
      e.parked = st;
      st.launched = false; // a fresh garrison: it can be launched again
      if (tell) g.say(`SHIPS OF THE ${st.faction.name.toUpperCase()} ARRIVE TO GUARD THE ${st.name.toUpperCase()}`, st.faction.color);
    }
    if (tell) st.reinforceSaid = true;
  };

  function checkGarrison(g, st, dt) {
    const R = S().stations.reinforce;
    if (!R || st.destroyed) return;
    // Still has guards: parked, on their way, or launched and still fighting close by.
    const guarded = g.enemies.some((e) => !e.dead && (e.parked === st || e.reinforce === st ||
      (e.home === st && Math.hypot(e.x - st.x, e.y - st.y) < R.guardRange)));
    if (guarded) { st.reinforceIn = null; return; }
    if (st.reinforceIn == null) { st.reinforceIn = g.rng.range(R.delay[0], R.delay[1]); st.reinforceSaid = false; return; }
    st.reinforceIn -= dt;
    if (st.reinforceIn <= 0) { st.reinforceIn = null; sendReinforcements(g, st); }
  }

  N.stationHostile = (st) => N.hated || st.faction.rep <= S().factions.hostileBelow;

  // Send the parked ships out. Against the player, they come in angry.
  N.launchStation = function (g, st, againstPlayer) {
    st.launched = true;
    let n = 0;
    for (const e of g.enemies) {
      if (e.parked !== st) continue;
      e.parked = null;
      n++;
      e.vx = st.vx + Math.cos(e.parkA) * 120;
      e.vy = st.vy + Math.sin(e.parkA) * 120;
      if (againstPlayer) { e.angry = true; e.revenge = g.ship; e.think = 0; }
    }
    if (n) g.say(`THE ${st.name.toUpperCase()} IS LAUNCHING ${n} SHIP${n > 1 ? 'S' : ''}!`, N.COLORS.red);
  };

  // Shooting a station: it shrugs off the damage, but its faction remembers and its ships come out.
  // A peaceful station gives you the benefit of the doubt at first: each shot raises the odds it decides
  // you meant it (10%, 20%... 50%), and past that many it stops believing it was an accident.
  N.angerStation = function (g, st) {
    const F = S().factions, f = st.faction, T = S().stations;
    if (!st.angryAtPlayer && !N.stationHostile(st)) {
      const since = g.time - (st.strikeT ?? -99);
      if (since < T.sameShotSeconds) return;      // the rest of one shot (a spread, a beam): already judged
      if (since > T.forgetSeconds) st.strikes = 0; // left it alone long enough: the slate's clean again
      st.strikeT = g.time;
      st.strikes = (st.strikes || 0) + 1;
      const odds = st.strikes > T.accidentShots ? 1 : st.strikes * T.angerPerShot;
      if (!g.rng.chance(odds)) {
        g.say(`THE ${st.name.toUpperCase()}: ${st.strikes === 1 ? 'WATCH YOUR FIRE, PILOT.' : 'CEASE FIRE!'}`, N.COLORS.gold);
        return;
      }
      N.wingmenWitness(g, st); // shooting up a peaceful station
    }
    f.foughtYou = true; // no tribute after that
    if (g.time - st.angerT > 1) {
      st.angerT = g.time;
      const was = f.rep <= F.hostileBelow;
      f.rep -= S().stations.repPerHit;
      if (!was && f.rep <= F.hostileBelow) g.say(`THE ${f.name.toUpperCase()} ARE NOW HOSTILE TO YOU`, N.COLORS.red);
    }
    st.angryAtPlayer = true;
    if (!st.launched) N.launchStation(g, st, true);
  };

  // ---------------- the station's big gun ----------------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const alive = (g, t) => !!t && (t === g.ship ? g.alive : !t.dead && (t.life === undefined || t.life > 0));
  N.stationAngry = (g, st) => N.stationHostile(st) || st.angryAtPlayer;

  // Who the gun goes after: you (if it's angry with you), rocks that threaten the hull, ships at war with it.
  const reachOf = (tu) => S().stations.turretRange * (S().stationWeapons[tu.kind].range || 1);
  N.turretReach = reachOf;
  function turretTarget(g, st) {
    const T = S().stations;
    if (g.alive && N.stationAngry(g, st) && dist(st, g.ship) < reachOf(st.turret)) return g.ship;
    let best = null, bd = st.r + T.threatRange;
    for (const a of g.asteroids) {
      if (a.dead) continue;
      const d = dist(a, st);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) return best;
    // Monsters attacking it, or coming close.
    for (const m of g.monsters) {
      if (m.dead || N.petTruce(g, m, st)) continue; // the monster that's adopted you is welcome here
      const d = dist(m, st);
      if (m.type === 'leviathan' && m.prey !== st && st.monsterThreat !== m) continue; // don't start a fight with a passing giant
      if ((m.target === st || st.monsterThreat === m || d < st.r + T.threatRange + 250) && d < T.turretRange && d < bd + 400) { bd = d; best = m; }
    }
    if (best) return best;
    bd = T.turretRange;
    for (const e of g.enemies) {
      if (e.dead || !N.atWar(st.faction, e.faction)) continue;
      const d = dist(e, st);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // Everything lying along the gun's line of fire, out to `len`.
  function alongLine(g, st, angle, len, hitPlayer) {
    const c = Math.cos(angle), s = Math.sin(angle), hits = [];
    const test = (o, r) => {
      const dx = o.x - st.x, dy = o.y - st.y, along = dx * c + dy * s;
      if (along < 0 || along > len) return;
      if (Math.abs(dx * -s + dy * c) < r) hits.push({ o, along });
    };
    for (const a of g.asteroids) if (!a.dead) test(a, a.r);
    for (const e of g.enemies) if (!e.dead && !e.parked && e.faction !== st.faction) test(e, e.r);
    for (const m of g.monsters) if (!m.dead && !N.petTruce(g, m, st)) test(m, m.r);
    if (hitPlayer && g.alive) test(g.ship, g.ship.shield ? S().shield.radius : g.ship.r);
    return hits.sort((a, b) => a.along - b.along);
  }

  function strike(g, st, o, dmg) {
    const K = N.combat;
    if (o === g.ship) K.stationHitPlayer(g, dmg, st);
    else if (o.verts) K.breakAsteroid(g, o, 0, 0);
    else if (o.kind === 'monster') N.damageMonster(g, o, dmg, st);
    else K.damageEnemy(g, o, dmg, null);
  }

  function updateTurret(g, st, dt) {
    const tu = st.turret, W = S().stationWeapons[tu.kind], T = S().stations;
    tu.cool -= dt;
    tu.flash = Math.max(0, tu.flash - dt);
    const turnTo = (a, rate) => {
      let diff = Math.atan2(Math.sin(a - tu.angle), Math.cos(a - tu.angle));
      tu.angle += Math.max(-rate * dt, Math.min(rate * dt, diff));
      return Math.abs(diff);
    };
    if (tu.phase === 'idle') {
      if (!alive(g, tu.target) || N.petTruce(g, tu.target, st) || Math.random() < dt * 2) tu.target = turretTarget(g, st);
      st.target = tu.target;
      const t = alive(g, tu.target) ? tu.target : null;
      if (!t) return;
      const off = turnTo(Math.atan2(t.y - st.y, t.x - st.x), 1.6);
      if (off < 0.08 && tu.cool <= 0) {
        tu.phase = 'charge';
        tu.t = W.charge;
        // A lance locks onto where its target is right now and fires there: move, and it misses.
        tu.lockAngle = Math.atan2(t.y - st.y, t.x - st.x);
        tu.angle = tu.lockAngle;
        N.audio.stationCharge(W.charge);
      }
    } else if (tu.phase === 'charge') {
      const t = alive(g, tu.target) ? tu.target : null;
      if (tu.kind !== 'lance' && tu.kind !== 'rail' && t) turnTo(Math.atan2(t.y - st.y, t.x - st.x), 1.0);
      tu.t -= dt;
      if (tu.t > 0) return;
      const angry = N.stationAngry(g, st);
      if (tu.kind === 'lance' || tu.kind === 'rail') { // a rail driver is a lance that hits harder and reaches further
        for (const h of alongLine(g, st, tu.lockAngle, reachOf(tu), angry)) strike(g, st, h.o, W.damage * (st.damageScale || 1));
        tu.flash = 0.25;
        tu.angle = tu.lockAngle;
        tu.phase = 'idle';
        tu.cool = W.cooldown;
        if (tu.kind === 'rail') N.audio.boom(0); // a deep thump under the crack
        N.audio.stationLance();
      } else if (tu.kind === 'pulsar') {
        for (let i = 0; i < W.shots; i++) {
          const a = tu.angle + (i - (W.shots - 1) / 2) * 0.06;
          g.bullets.push({
            x: st.x + Math.cos(a) * (st.r + 12), y: st.y + Math.sin(a) * (st.r + 12),
            bvx: st.vx + Math.cos(a) * W.speed * (1 - i * 0.05), bvy: st.vy + Math.sin(a) * W.speed * (1 - i * 0.05),
            vx: 0, vy: 0, life: T.turretRange / W.speed + 0.3, age: 0,
            owner: 'ship', shooter: st, shooterName: `${st.name}'s ${tu.name}`,
            hitsPlayer: tu.target === g.ship, heavy: true,
            damage: W.damage * (st.damageScale || 1), proj: 'orb', r: 7, pierce: 0, color: tu.color,
          });
        }
        tu.flash = 0.15;
        tu.phase = 'idle';
        tu.cool = W.cooldown;
        N.audio.stationPulsar();
      } else {
        tu.phase = 'fire';
        tu.t = W.duration;
        N.audio.stationBeam(W.duration);
      }
    } else if (tu.phase === 'fire') { // the beam: sweeps after its target, burning everything in the way
      const t = alive(g, tu.target) ? tu.target : null;
      if (t) turnTo(Math.atan2(t.y - st.y, t.x - st.x), 0.9);
      const hits = alongLine(g, st, tu.angle, T.turretRange, N.stationAngry(g, st));
      tu.beamLen = T.turretRange;
      for (const h of hits) strike(g, st, h.o, W.dps * dt * (st.damageScale || 1));
      tu.t -= dt;
      if (tu.t <= 0) { tu.phase = 'idle'; tu.cool = W.cooldown; }
    }
  }

  // A station takes damage (from you, rocks, or its enemies). 1000 hull: possible to destroy, but insane.
  N.makeTurret = makeTurret;   // capital ships use the same guns
  N.updateTurret = updateTurret;

  N.damageStation = function (g, st, dmg, attacker) {
    if (st.gone) return;
    st.hp -= dmg;
    st.flash = 0.08;
    if (attacker === 'player') N.angerStation(g, st);
    if (st.hp <= 0) destroyStation(g, st, attacker);
  };

  function destroyStation(g, st, killer) {
    const K = N.combat, R = S().rareEarths;
    st.gone = true;
    st.destroyed = true; // (gone is also how space forgets a station far behind)
    for (const p of N.stationParts(st)) for (let i = 0; i < 6; i++) { // every module goes up
      const a = Math.random() * Math.PI * 2, d = Math.random() * p.r;
      K.explode(g, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 70, i % 2 ? st.faction.color : N.COLORS.white);
    }
    N.audio.death();
    g.say(`THE ${st.name.toUpperCase()} HAS BEEN DESTROYED!`, N.COLORS.gold);
    // Its whole faction will never forgive you.
    if (killer === 'player') {
      st.faction.rep = Math.min(st.faction.rep, -100);
      g.stats.stations = (g.stats.stations || 0) + 1;
      for (const e of g.enemies) if (e.faction === st.faction) { e.angry = true; e.revenge = g.ship; }
    }
    if (!st.launched) N.launchStation(g, st, killer === 'player');
    if (N.atomizing) return; // a big missile: its whole haul is vaporized with it
    // The haul: rare earths, supplies, and its upgrade stock floating free as gold stars.
    const more = st.size || 1; // a bigger complex holds a bigger haul
    for (let i = 0; i < g.rng.int(6, 10) * more; i++) {
      K.spawnPickup(g, st.x + g.rng.range(-st.r, st.r), st.y + g.rng.range(-st.r, st.r), st.vx, st.vy,
        N.weighted(g.rng, R.weights), g.rng.int(R.amount[0] + 1, R.amount[1] + 3), true);
    }
    for (let i = 0; i < g.rng.int(4, 7) * more; i++) {
      const kind = N.weighted(g.rng, { fuel: 1, food: 1, water: 1, ammo: 1 });
      K.spawnPickup(g, st.x + g.rng.range(-st.r, st.r), st.y + g.rng.range(-st.r, st.r), st.vx, st.vy, kind, K.barsOf(kind, g.rng.int(3, 6)), true);
    }
    for (const k in st.stock) for (let i = 0; i < st.stock[k]; i++) K.spawnUpgrade(g, st.x, st.y, st.vx, st.vy, k);
  }

  N.updateStations = function (g, dt) {
    const T = S().stations, s = g.ship;
    g.dockOffer = null;
    for (const st of g.stations) {
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.angle += st.spin * dt;
      if (st.parts) for (const p of st.parts) p.rot = (p.rot || 0) + p.spin * dt; // each module turns a little on its own
      const d = Math.hypot(st.x - s.x, st.y - s.y);
      if (!st.seen && Math.abs(st.x - s.x) < N.view.w / 2 + st.r && Math.abs(st.y - s.y) < N.view.h / 2 + st.r) {
        st.seen = true;
        const f = st.faction;
        if (!f.seen) { f.seen = true; g.say(`NEW FACTION: THE ${f.name.toUpperCase()} (${N.ACTIVITY_LABEL(f.activity)})`, f.color); }
        const gun = st.turret.name.toUpperCase();
        const big = st.size > 1 ? (st.size >= 5 ? 'A GREAT RING STATION: ' : `A ${st.size}-MODULE COMPLEX: `) : '';
        const guns = st.mounts ? `${st.mounts.length} GUNS, THE BIGGEST A ${(st.mounts.find((m) => m.turret.kind === 'rail') || st.mounts[0]).turret.name.toUpperCase()}` : `ARMED WITH A ${gun}`;
        if (N.stationHostile(st)) g.say(`WARNING: ${big}THE ${st.name.toUpperCase()} IS HOSTILE TERRITORY. ${guns}.`, N.COLORS.red);
        else g.say(`STATION: ${big}THE ${st.name.toUpperCase()} (${guns}). FLY SLOWLY UP TO A DOCKING ARM.`, N.COLORS.green);
      }
      if (g.alive && !st.launched && N.stationAngry(g, st) && d < T.alertRange) N.launchStation(g, st, true); // (angry: a fresh garrison comes out at you too)
      checkGarrison(g, st, dt);
      st.flash = Math.max(0, st.flash - dt);
      if (st.mounts) { // a complex: every module's gun rides along and fights on its own
        const parts = N.stationParts(st);
        st.mounts.forEach((m, i) => {
          m.x = parts[i].x; m.y = parts[i].y; m.vx = st.vx; m.vy = st.vy;
          m.angryAtPlayer = st.angryAtPlayer;
          updateTurret(g, m, dt);
        });
        st.target = st.mounts[0].target;
      } else updateTurret(g, st, dt);
      if (st.siegeIn !== null && st.seen) { // the siege starts a while after you find the station
        st.siegeIn -= dt;
        if (st.siegeIn <= 0) { st.siegeIn = null; if (!g.monsters.some((m) => m.type === 'leviathan')) N.director.siege(g, st); }
      }
      // Docking (the user's design): fly slowly up to a docking arm and its tractor beam draws you in; you dock on
      // your own, no question asked. Undock and you're left there: it won't grab you again until you've flown off
      // and come back. A capital ship's shuttle goes across when you're slow and close.
      const rel = Math.hypot(s.vx - st.vx, s.vy - st.vy), gap = N.stationGap(st, s.x, s.y);
      if (g.dockDeclined === st) { if (gap > T.dockRange + 80) g.dockDeclined = null; }
      else if (g.alive && !g.docking && !g.dockNow && rel < T.dockSpeed) { // (not while a dock is already on its way)
        let port = null;
        if (s.design.capital) { if (gap < T.dockRange + s.r) port = { capital: true }; }
        else {
          let bd = T.tractorRange;
          for (const p of N.stationPorts(st, s.r)) { const d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; port = p; } }
        }
        if (port) {
          if (N.stationAngry(g, st)) { // they won't have you
            g.say(`DOCKING DENIED. THE ${st.faction.name.toUpperCase()} DON'T DEAL WITH YOU.`, N.COLORS.red);
            g.dockDeclined = st;
          } else if (port.capital) g.dockNow = st;
          else { g.docking = { st, k: port.k, j: port.j }; N.audio.tractor(); }
        }
      }
    }
  };

  // The tractor beam: holds you to the arm's docking point and reels you in. Fire any thruster to break away.
  N.updateTractor = function (g, dt) {
    const d = g.docking, s = g.ship, inp = N.input;
    if (!d) return;
    const st = d.st;
    if (st.gone || !g.alive) { g.docking = null; return; }
    if (inp.thrust() || inp.reverse() || inp.strafeLeft() || inp.strafeRight()) { // broke away
      g.docking = null; g.dockDeclined = st;
      g.say('BROKE AWAY FROM THE TRACTOR BEAM', N.COLORS.dim);
      return;
    }
    const p = N.stationPorts(st, s.r).find((q) => q.k === d.k && q.j === d.j);
    if (!p) { g.docking = null; return; }
    d.tipX = p.tipX; d.tipY = p.tipY;
    const dx = p.x - s.x, dy = p.y - s.y, dist = Math.hypot(dx, dy), k = S().stations.tractorPull;
    const pull = Math.min(140, dist * k) / Math.max(dist, 1);
    s.vx = st.vx + dx * pull; s.vy = st.vy + dy * pull;
    // turn the nose in toward the station, gently
    const face = Math.atan2(st.y - s.y, st.x - s.x);
    const diff = Math.atan2(Math.sin(face - s.angle), Math.cos(face - s.angle));
    s.angle += Math.max(-2 * dt, Math.min(2 * dt, diff));
    if (dist < 10) { s.x = p.x; s.y = p.y; g.docking = null; g.dockNow = st; } // (the arm swings as the station turns: close enough)
  };

  // ---------------- trading ----------------
  const GOODS = [
    { key: 'KeyF', label: 'Fuel', id: 'fuel' },
    { key: 'KeyR', label: 'Rations', id: 'food' },
    { key: 'KeyW', label: 'Water', id: 'water' },
    { key: 'KeyA', label: 'Ammo rounds', id: 'ammo' },
    { key: 'Digit1', label: 'Cerium (Ce)', id: 'Ce' },
    { key: 'Digit2', label: 'Neodymium (Nd)', id: 'Nd' },
    { key: 'Digit3', label: 'Dysprosium (Dy)', id: 'Dy' },
    { key: 'Digit4', label: 'Terbium (Tb)', id: 'Tb' },
  ];

  const itemName = (gd) => (N.KIND[gd.id].element ? gd.label : gd.label.toLowerCase());

  // st is a station, or a ship's little shop (which has buyMul/sellMul, limited goods and limited credits).
  // Cheap everyday supplies are priced to a tenth of a credit (so differences between stations, and shortages, show).
  const price = (st, id, buying) => {
    const p = S().trade.base[id] * st.prices[id] * N.shortPrice(st, id) * ((st.market && st.market[id]) || 1) *
      (buying ? S().trade.buyMarkup * (st.buyMul || 1) : (st.sellMul || 1));
    return N.KIND[id].element ? Math.max(1, Math.round(p)) : Math.max(0.1, Math.round(p * 10) / 10);
  };
  const credits = (x) => Math.round(x * 10) / 10; // for messages: 14 credits, not 14.000000001
  const repairCost = (st) => Math.max(1, Math.round(S().trade.repairPerPoint * st.prices.repair));

  function roomFor(s, id) {
    const free = Math.max(0, N.holdCapacity(s) - N.holdUsed(s)) / S().cargo.tons[id];
    if (id === 'fuel' || id === 'food' || id === 'water') return Math.floor(N.maxOf(s, id) - s[id] + free);
    if (id === 'ammo') {
      const racks = s.weapons.filter((w) => !w.energy).reduce((t, w) => t + Math.max(0, S().ammo.maxPerWeapon - w.rounds), 0);
      return Math.floor(free + racks);
    }
    return Math.floor(free);
  }

  // A station's rare earth market: each unit traded moves the price (down when you sell, up when you buy).
  const isMarket = (st, id) => !!(st.market && st.earths && N.KIND[id].element);
  // How a station feels about a rare earth right now: NOT WANTED only while they're well stocked with it.
  const demandOf = (st, id) => {
    const d = st.demand && st.demand[id];
    return d === 'refused' && st.earths && st.earths[id] < S().trade.refuseFrom ? 'low' : d;
  };
  const stepOf = (st, id) => (st.demand && st.demand[id] === 'wanted' ? S().trade.wantedStep : S().trade.step);
  const marketMsg = (st, id, before) => {
    const now = price(st, id, false);
    return now === before ? '' : ` Their price ${now < before ? 'fell' : 'rose'} from ${before} to ${now}.`;
  };

  function sell(g, gd, all) {
    const s = g.ship, have = Math.floor(s.hold[gd.id] || 0);
    if (have <= 0) { g.tradeMsg = `You have no ${itemName(gd)} in the hold to sell.`; return; }
    const st = g.docked, p = price(st, gd.id, false);
    if (demandOf(st, gd.id) === 'refused') { g.tradeMsg = `They don't want any ${itemName(gd)}. Try another station.`; N.audio.empty(); return; }
    let qty = all ? have : Math.min(S().trade.lotSize, have);
    if (isMarket(st, gd.id)) { // one unit at a time, each a little cheaper than the last
      qty = Math.min(qty, S().trade.earthMax - st.earths[gd.id]); // they only have room for so much
      if (qty <= 0) { g.tradeMsg = `Sorry, our hold is full of ${itemName(gd)}. We can't take any more.`; N.audio.empty(); return; }
      let total = 0;
      for (let i = 0; i < qty; i++) { total += price(st, gd.id, false); st.market[gd.id] *= 1 - stepOf(st, gd.id); }
      st.earths[gd.id] += qty;
      s.hold[gd.id] -= qty;
      s.credits += total;
      g.tradeMsg = `Sold ${qty} ${itemName(gd)} for ${total.toLocaleString()} credits.` + marketMsg(st, gd.id, p);
      N.audio.pickup();
      return;
    }
    if (st.credits !== undefined) { // a ship only has so much money
      qty = Math.min(qty, Math.floor(st.credits / p));
      if (qty <= 0) { g.tradeMsg = "They can't afford any more."; return; }
      st.credits -= qty * p;
      st.goods[gd.id] = (st.goods[gd.id] || 0) + qty;
    }
    s.hold[gd.id] -= qty;
    s.credits += qty * p;
    g.tradeMsg = `Sold ${qty} ${itemName(gd)} for ${credits(qty * p)} credits.`;
    N.audio.pickup();
  }

  function buy(g, gd, all) {
    const s = g.ship, p = price(g.docked, gd.id, true);
    const st = g.docked, room = roomFor(s, gd.id), afford = Math.floor(s.credits / p);
    if (isMarket(st, gd.id)) { // their stock is limited, and each unit costs a little more than the last
      const before = price(st, gd.id, false), want = Math.min(all ? Infinity : S().trade.lotSize, room, st.earths[gd.id]);
      let qty = 0, total = 0;
      while (qty < want && s.credits - total >= price(st, gd.id, true)) { total += price(st, gd.id, true); st.market[gd.id] *= 1 + stepOf(st, gd.id); qty++; }
      if (qty <= 0) {
        g.tradeMsg = st.earths[gd.id] <= 0 ? `They have no ${itemName(gd)} left to sell.` : room <= 0 ? 'No room for that.' : 'Not enough credits.';
        return;
      }
      st.earths[gd.id] -= qty;
      s.credits -= total;
      N.give(g, gd.id, qty, s.x, s.y);
      g.tradeMsg = `Bought ${qty} ${itemName(gd)} for ${total.toLocaleString()} credits.` + marketMsg(st, gd.id, before) +
        (st.earths[gd.id] <= 0 ? ' That was the last of it.' : '');
      N.audio.pickup();
      return;
    }
    const left = st.goods ? st.goods[gd.id] || 0 : Infinity; // a ship only carries a little
    const qty = Math.min(all ? Infinity : S().trade.lotSize, room, afford, left);
    if (qty <= 0) {
      g.tradeMsg = left <= 0 ? `They don't have any ${itemName(gd)}.` : room <= 0 ? 'No room for that.' : 'Not enough credits.';
      if (left > 0 && room > 0) N.missions.broke(g, p * S().trade.lotSize); // a trade ship may offer you a way to earn it
      return;
    }
    if (st.goods) st.goods[gd.id] -= qty;
    s.credits -= qty * p;
    N.give(g, gd.id, qty, s.x, s.y);
    g.tradeMsg = `Bought ${qty} ${itemName(gd)} for ${credits(qty * p)} credits.`;
    N.audio.pickup();
  }

  function repair(g, all) {
    const s = g.ship, own = Math.max(0, Math.floor(N.maxOf(s, 'hull') - s.hull)), cost = repairCost(g.docked);
    const need = own + N.tetherRepairNeed(s); // your ship first, then any tether ships on the line
    if (need <= 0) { g.tradeMsg = 'The hull is already in one piece.'; return; }
    const pts = Math.min(all ? need : S().trade.lotSize, need, Math.floor(s.credits / cost));
    if (pts <= 0) { g.tradeMsg = 'Not enough credits for repairs.'; return; }
    s.hull += Math.min(pts, own);
    N.repairTethers(s, pts - Math.min(pts, own));
    s.credits -= pts * cost;
    g.tradeMsg = `Repaired ${pts} hull for ${pts * cost} credits.`;
    N.audio.pickup();
  }

  // Upgrade modules are worth a lot: a way out when you have no cargo and no money.
  const UP_ORDER = ['engines', 'armor', 'fuel', 'rations', 'water', 'maneuvering', 'cargo'];
  const upgradePrice = (st, buying) => Math.round(S().trade.upgradeValue * (st.prices.upgrade || 1) * (buying ? S().trade.upgradeMarkup : 1));
  const thrusterCost = (st) => Math.round(S().thrusters.repairCost * (st.prices.thruster || 1));

  function sellUpgrade(g, type) {
    const s = g.ship, U = N.UPGRADES[type];
    if (!s.up[type]) { g.tradeMsg = `You have no ${U.name} to sell.`; return; }
    const p = upgradePrice(g.docked);
    s.up[type]--;
    s.credits += p;
    g.tradeMsg = `Sold ${/^[AEIOU]/.test(U.name) ? 'an' : 'a'} ${U.name} module for ${p} credits.`;
    N.audio.pickup();
  }

  function buyUpgrade(g, type) {
    const s = g.ship, st = g.docked, U = N.UPGRADES[type], always = type === 'cargo'; // every station expands holds
    if (!always && !st.stock[type]) { g.tradeMsg = `This station has no ${U.name} for sale${s.up[type] ? ` (you have ${s.up[type]})` : ''}.`; return; }
    if (always && (s.up.cargo || 0) >= S().cargo.maxExpansions) { g.tradeMsg = `Your hold's been expanded as far as it'll go (${S().cargo.maxExpansions} times).`; return; }
    if (N.upTotal(s) >= S().upgrades.max) { g.tradeMsg = `Your ship can't carry more than ${S().upgrades.max} upgrades.`; return; }
    const p = upgradePrice(st, true);
    if (s.credits < p) { g.tradeMsg = `A ${U.name} costs ${p} credits. You have ${Math.floor(s.credits)}.`; return; }
    s.credits -= p;
    if (!always) st.stock[type]--;
    s.up[type] = (s.up[type] || 0) + 1;
    const left = always ? '' : st.stock[type] ? ` They have ${st.stock[type]} more.` : ' That was their last one.';
    g.tradeMsg = `Bought ${/^[AEIOU]/.test(U.name) ? 'an' : 'a'} ${U.name} for ${p.toLocaleString()} credits. You now have ${s.up[type]} (${U.effect} ${N.upPercent(s, type)}).${left}`;
    N.audio.upgradeChime();
  }

  const refitPrice = (st, type) => Math.round(S().trade.refitPrices[type] * (st.prices.upgrade || 1) / 50) * 50;

  function buyRefit(g) {
    const s = g.ship, st = g.docked;
    if (!st.refit) { g.tradeMsg = 'This station has no Pulse Blaster refit for sale.'; return; }
    const R = N.REFITS[st.refit], p = refitPrice(st, st.refit);
    if (s.refit === st.refit) { g.tradeMsg = `Your Pulse Blaster already has the ${R.name}.`; return; }
    if (s.credits < p) { g.tradeMsg = `The ${R.name} costs ${p} credits. You have ${Math.floor(s.credits)}.`; return; }
    s.credits -= p;
    s.refit = st.refit;
    s.refitOn = true;
    st.refit = null;
    g.tradeMsg = `${R.name} installed: your Pulse Blaster fires ${R.label}. Press 1 again in flight to switch it on or off.`;
    N.audio.upgradeChime();
  }

  // ---------------- ships for sale ----------------
  // The price: what the ship is worth (each station a little different), less what they give for yours.
  const shipPrice = (st) => {
    const Y = S().shipyard, o = st.shipForSale;
    return Math.max(Y.minPrice, Math.round((o.worth * (st.prices.upgrade || 1) - st.tradeIn) / 50) * 50);
  };

  // Press S once: what you'd get and lose. Press S again: it's yours.
  // The rarest deal there is: a capital ship, for a fortune and your ship. S once, then S again.
  function buyCapital(g) {
    const s = g.ship, st = g.docked, o = st.capitalForSale;
    if (s.credits < o.price) { g.shipConfirm = null; g.tradeMsg = `The ${o.design.name} costs ${o.price.toLocaleString()} credits and your ship. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    if (g.shipConfirm !== st) {
      g.shipConfirm = st;
      g.tradeMsg = `The ${o.design.name} for ${o.price.toLocaleString()} credits and your ship. Your upgrades and tether ships stay behind. Press S again to buy her.`;
      return;
    }
    g.shipConfirm = null;
    s.credits -= o.price;
    st.capitalForSale = null;
    N.becomeCapital(g, o.design, 1, 'bought');
    g.tradeMsg = `The ${o.design.name} is yours. She needs two to crew her: a pilot, and a gunner on a controller.`;
  }

  function buyShip(g) {
    const s = g.ship, st = g.docked, o = st.shipForSale;
    if (st.capitalForSale) { buyCapital(g); return; }
    if (!o) { g.shipConfirm = null; g.tradeMsg = 'This station has no ship for sale.'; return; }
    const p = shipPrice(st);
    if (g.shipConfirm !== st) {
      if (s.credits < p) { g.tradeMsg = `The ${o.name} costs ${p.toLocaleString()} credits and your ship. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
      g.shipConfirm = st;
      const ups = N.upTotal(s) - N.moduleCount(s), lose = []; // (the special modules are listed by name below)
      if (ups) lose.push(`your ${ups} upgrade module${ups > 1 ? 's' : ''} (sell them first: U)`);
      if (s.refit) lose.push(`your ${N.REFITS[s.refit].name}`);
      if (s.twinPulse) lose.push('your Twin Pulse');
      if (s.tractorBeam) lose.push('your tractor beam');
      if (s.weaponMount) lose.push('your Weapon Mount');
      if (s.generator) lose.push('your Generator');
      if (s.repairDroid) lose.push('your Repair Droid');
      if (s.design.autoGuns) lose.push('your autocannon');
      for (const k of N.modulesFitted(s)) lose.push(`your ${N.moduleName(s, k)}`);
      g.tradeMsg = `The ${o.name} for ${p.toLocaleString()} credits and your ship.` +
        (lose.length ? ` You'd lose ${lose.join(' and ')}.` : '') + ' Press S again to buy her.';
      return;
    }
    g.shipConfirm = null;
    const old = s.design.name, gunner = s.design.tailGun;
    s.credits -= p;
    s.design = N.shipFromOffer(s, o);
    s.r = s.design.r * 0.85;
    s.guns = null;
    delete s.design.autoGuns;
    if (gunner) { // the gunner comes along, and the new ship gets a tail gun (the autocannon stays behind)
      const T = S().twoPlayer;
      s.design.tailGun = true;
      s.design.crew = T.crewEats;
      s.design.traits = (s.design.traits === 'nothing special' ? '' : s.design.traits + ', ') + 'tail gunner';
    }
    for (const k in s.up) s.up[k] = 0;
    s.refit = null; s.refitOn = true; s.twinPulse = false; s.tractorBeam = false; s.weaponMount = false; s.generator = false; s.repairDroid = false; // like the refit, these stay with the old ship
    s.nanites = false; s.refinery = null;
    s.hull = N.maxOf(s, 'hull'); // she comes repaired
    for (const k in s.broken) s.broken[k] = false;
    st.shipForSale = null;
    g.stats.ships = (g.stats.ships || 0) + 1;
    g.tradeMsg = `The ${s.design.name} is yours (${s.design.traits}). The ${old} stays behind.` +
      (N.holdUsed(s) > N.holdCapacity(s) + 0.5 ? ' Your hold is over-full: sell some cargo.' : '');
    g.say(`NEW SHIP: THE ${s.design.name.toUpperCase()} (${s.design.traits.toUpperCase()})`, N.COLORS.gold);
    N.audio.upgradeChime();
    N.save.write(g);
  }

  const twinPrice = (st) => Math.round(S().twinPulse.price * (st.prices.upgrade || 1) / 50) * 50;
  function buyTwinPulse(g) {
    const s = g.ship, st = g.docked;
    if (!st.twinPulse) { g.tradeMsg = 'This station has no Twin Pulse for sale.'; return; }
    if (s.twinPulse) { g.tradeMsg = 'Your Pulse Blaster already has Twin Pulse.'; return; }
    const p = twinPrice(st);
    if (s.credits < p) { g.tradeMsg = `Twin Pulse costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.twinPulse = true;
    st.twinPulse = false;
    g.tradeMsg = `Twin Pulse installed: every Pulse Blaster shot now fires twice, for ${Math.round((S().twinPulse.costMul - 1) * 100)}% more energy.`;
    N.audio.upgradeChime();
  }

  // A Weapon Mount: one more hard point, one per ship (the user's design).
  const mountPrice = (st) => Math.round(S().weaponMount.price * (st.prices.upgrade || 1) / 50) * 50;
  function buyWeaponMount(g) {
    const s = g.ship, st = g.docked;
    if (s.weaponMount) { g.tradeMsg = 'Your ship already has a Weapon Mount. One is all the hull will take.'; return; }
    if (!st.weaponMount) { g.tradeMsg = 'This station has no Weapon Mount for sale.'; return; }
    const p = mountPrice(st);
    if (s.credits < p) { g.tradeMsg = `A Weapon Mount costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.weaponMount = true;
    st.weaponMount = false;
    g.tradeMsg = `Weapon Mount fitted: you have ${N.hardpointsAll(s)} hard points now.`;
    N.audio.upgradeChime();
  }

  // A Generator: the Pulse cells refill faster. One per ship (the user's design).
  const generatorPrice = (st) => Math.round(S().generator.price * (st.prices.upgrade || 1) / 50) * 50;
  function buyGenerator(g) {
    const s = g.ship, st = g.docked;
    if (s.generator) { g.tradeMsg = 'Your ship already has a Generator.'; return; }
    if (!st.generator) { g.tradeMsg = 'This station has no Generator for sale.'; return; }
    const p = generatorPrice(st);
    if (s.credits < p) { g.tradeMsg = `A Generator costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.generator = true;
    st.generator = false;
    g.tradeMsg = `Generator fitted: your Pulse cells refill ${S().generator.pulseMul} times as fast.`;
    N.audio.upgradeChime();
  }

  // A Repair Droid: the hull's own repair (up to half) goes faster. One per ship (the user's design).
  const droidPrice = (st) => Math.round(S().repairDroid.price * (st.prices.upgrade || 1) / 50) * 50;
  function buyRepairDroid(g) {
    const s = g.ship, st = g.docked;
    if (s.repairDroid) { g.tradeMsg = 'Your ship already has a Repair Droid.'; return; }
    if (!st.repairDroid) { g.tradeMsg = 'This station has no Repair Droid for sale.'; return; }
    const p = droidPrice(st);
    if (s.credits < p) { g.tradeMsg = `A Repair Droid costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.repairDroid = true;
    st.repairDroid = false;
    g.tradeMsg = `Repair Droid aboard: your hull mends itself ${S().repairDroid.repairMul} times as fast (up to half).`;
    N.audio.upgradeChime();
  }

  // The autocannon: one turret at a time looks after itself. Only offered to a ship that has turrets.
  const autoPrice = (st, s) => Math.round((s.design.capital ? S().autocannon.pricePerTurret : S().autocannon.priceSmall) *
    (st.prices.upgrade || 1) / 50) * 50;
  const autoOffered = (st, s, g) => !st.isShip && st.autoCannon && N.autoCannonAllowed(g || N.debug.game) && N.autoTurrets(s) < N.capitalGuns(s).length;
  // A battered one can be put right at any station (not at a trader's ship).
  const autoRepairPrice = (st, s) => Math.max(10, Math.round(S().autocannon.repairPrice * N.autoTurrets(s) * N.autoWear(s) *
    (st.prices.repair || 1) / 10) * 10);
  const autoRepairOffered = (st, s) => !st.isShip && N.autoTurrets(s) > 0 && N.autoWear(s) > 0.005;
  function buyAutoCannon(g) {
    const s = g.ship, st = g.docked;
    if (autoRepairOffered(st, s)) { // G repairs first; buy the next one after
      const p = autoRepairPrice(st, s);
      if (s.credits < p) { g.tradeMsg = `Repairing the autocannon costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
      s.credits -= p;
      s.design.autoWear = 0;
      g.tradeMsg = 'Autocannon repaired. Its aim is true again (as true as it ever was).';
      N.audio.pickup();
      return;
    }
    if (!autoOffered(st, s, g)) return;
    const p = autoPrice(st, s);
    if (s.credits < p) { g.tradeMsg = `The autocannon costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.design.autoGuns = (s.design.autoGuns || 0) + 1;
    const n = N.autoTurrets(s), of = N.capitalGuns(s).length;
    g.tradeMsg = of > 1 ? `Autocannon fitted: ${n} of ${of} turrets now fire on their own.` : 'Autocannon fitted: the tail gun now fires on its own.';
    N.audio.upgradeChime();
  }

  // A weapon from your hold (the first one in it; SHIFT: all of them). Stations only.
  const weaponSellPrice = (st, w) => Math.max(25, Math.round(N.weaponValue(w) * S().weapons.sellShare * (st.prices.upgrade || 1) / 25) * 25);
  function sellWeapon(g, all) {
    const s = g.ship, st = g.docked;
    if (!s.stowed || !s.stowed.length) { g.tradeMsg = 'No weapons in your hold to sell. (Take one off its hard point in the cargo screen, J, first.)'; return; }
    let n = 0, total = 0;
    do { const w = s.stowed.shift(); total += weaponSellPrice(st, w); n++; } while (all && s.stowed.length);
    s.credits += total;
    g.tradeMsg = n > 1 ? `Sold ${n} weapons for ${total.toLocaleString()} credits.` : `Sold it for ${total.toLocaleString()} credits.`;
    N.audio.pickup();
  }

  // Selling a weapon off a hard point (the user's design). I asks which one (the same number key it has in
  // flight; never the Pulse Blaster), then "are you sure?" Y / N. Weapons in the hold go with Z, no question.
  // Returns true while it's handling the keys (so they don't do anything else on the trade screen).
  function sellMountedKeys(g, inp) {
    const s = g.ship, st = g.docked;
    if (g.sellMounted && g.sellMounted.st !== st) g.sellMounted = null; // left over from another visit
    const q = g.sellMounted;
    if (!q) {
      if (!inp.pressed('KeyI') || st.isShip) return false;
      if (s.weapons.length < 2) { g.tradeMsg = 'No weapons on your hard points to sell. (The Pulse Blaster stays with the ship.)'; return true; }
      g.sellMounted = { step: 'pick', st };
      g.tradeMsg = 'Sell which installed weapon? ' + s.weapons.slice(1).map((w, i) =>
        `[${i + 2}] ${w.name} ${weaponSellPrice(st, w).toLocaleString()}`).join('   ') + '   [Esc] never mind';
      return true;
    }
    if (inp.pressed('Escape') || inp.pressed('KeyN') || (q.step === 'pick' && inp.pressed('KeyI'))) {
      g.sellMounted = null; g.tradeMsg = 'Kept your weapons.'; return true;
    }
    if (q.step === 'pick') {
      for (let i = 1; i < s.weapons.length && i < 9; i++) {
        if (!inp.pressed('Digit' + (i + 1)) && !inp.pressed('Numpad' + (i + 1))) continue;
        const w = s.weapons[i];
        g.sellMounted = { step: 'sure', w, st };
        g.tradeMsg = `Are you sure you want to sell your installed ${w.name} for ${weaponSellPrice(st, w).toLocaleString()} credits? It leaves an empty hard point.   [Y] yes   [N] no`;
        return true;
      }
      return inp.anyPressed();
    }
    if (inp.pressed('KeyY')) {
      const w = q.w, i = s.weapons.indexOf(w);
      g.sellMounted = null;
      if (i < 1) { g.tradeMsg = 'That weapon is gone.'; return true; }
      const p = weaponSellPrice(st, w);
      s.weapons.splice(i, 1);
      if (s.slot === i) s.slot = 0;          // you sold the one you had selected
      else if (s.slot > i) s.slot--;         // the guns after it move up a key
      s.credits += p;
      g.tradeMsg = `Sold the ${w.name} for ${p.toLocaleString()} credits. You have a free hard point.`;
      N.audio.pickup();
      return true;
    }
    return inp.anyPressed();
  }

  function repairThrusters(g) {
    const s = g.ship, cost = thrusterCost(g.docked);
    const broken = Object.keys(s.broken).filter((k) => s.broken[k]);
    if (!broken.length) { g.tradeMsg = 'All thrusters are working.'; return; }
    let fixed = 0;
    for (const k of broken) {
      if (s.credits < cost) break;
      s.broken[k] = false;
      s.credits -= cost;
      fixed++;
    }
    g.tradeMsg = fixed ? `Repaired ${fixed} thruster${fixed > 1 ? 's' : ''} for ${fixed * cost} credits.` : 'Not enough credits to fix a thruster.';
    if (fixed) N.audio.pickup();
  }

  N.trade = {
    GOODS, UP_ORDER, price, demandOf, mountPrice, generatorPrice, droidPrice, repairCost, weaponSellPrice, upgradePrice, thrusterCost, refitPrice, shipPrice, twinPrice, autoPrice, autoOffered, autoRepairPrice, autoRepairOffered,
    // Returns 'undock' when the player leaves.
    handleKeys(g, inp) {
      const all = inp.shift();
      if (sellMountedKeys(g, inp)) return null;        // I: selling a weapon off a hard point (asks first)
      if (N.missions.handleKeys(g, inp)) return null; // Y / X: a job on offer
      if (inp.pressed('KeyG')) { buyAutoCannon(g); return null; } // the shuttle can bring one out to a capital ship too
      if (inp.pressed('KeyD')) { N.buyDrone(g); return null; }    // drones (stations and trade ships)
      if (!g.docked.isShip && inp.pressed('KeyZ')) { sellWeapon(g, inp.shift()); return null; } // weapons from your hold
      for (const k in N.MODULES) if (inp.pressed(N.MODULES[k].key)) { // nanites (N) and a refinery (E): stations and traders
        N.tradeModule(g, k, g.tradeMode === 'sell' && g.tradePage === 'upgrades' && !g.docked.isShip);
        return null;
      }
      if (g.ship.design.capital && !g.docked.isShip && (inp.pressed('KeyU') || inp.pressed('KeyH') || inp.pressed('KeyT') || inp.pressed('KeyS'))) {
        g.tradeMsg = "Your ship's too big to come in. The shuttle can trade, nothing more. (Your crew repairs the hull with cerium.)";
        return inp.pressed('Escape') ? 'undock' : null;
      }
      if (g.docked.isShip && inp.pressed('KeyS')) { N.buyTether(g); return null; } // a trader's tether ship
      if (g.docked.isShip && inp.pressed('KeyV')) { N.buyNova(g); return null; }   // ...or a Nova Field
      if (g.docked.isShip && (inp.pressed('KeyU') || inp.pressed('KeyH') || inp.pressed('KeyT'))) {
        g.tradeMsg = "A ship can't do repairs or upgrades. You need a station for that.";
        return inp.pressed('Escape') ? 'undock' : null;
      }
      if (inp.pressed('KeyS')) { buyShip(g); return null; }
      if (g.shipConfirm && inp.anyPressed()) g.shipConfirm = null; // any other key: changed your mind
      if (inp.pressed('KeyU')) {
        g.tradePage = g.tradePage === 'upgrades' ? 'goods' : 'upgrades';
        if (g.tradePage === 'upgrades') g.tradeMode = 'buy'; // most people open this page to shop
        g.tradeMsg = g.tradePage === 'upgrades' ? 'Upgrade modules.' : 'Trading goods.';
      }
      if (inp.pressed('KeyB')) {
        g.tradeMode = g.tradeMode === 'buy' ? 'sell' : 'buy';
        g.tradeMsg = g.tradeMode === 'buy' ? 'Buying.' : 'Selling.';
      }
      if (g.tradePage === 'upgrades') {
        UP_ORDER.forEach((type, i) => { if (inp.pressed('Digit' + (i + 1))) (g.tradeMode === 'buy' ? buyUpgrade : sellUpgrade)(g, type); });
        if (inp.pressed('Digit8')) buyRefit(g);
        if (inp.pressed('Digit9')) buyTwinPulse(g);
        if (inp.pressed('Digit0')) N.buyTractorBeam(g);
        if (inp.pressed('KeyM')) buyWeaponMount(g);
        if (inp.pressed('KeyP')) buyGenerator(g);
        if (inp.pressed('KeyR')) buyRepairDroid(g);
      } else {
        for (const gd of GOODS) if (inp.pressed(gd.key)) (g.tradeMode === 'buy' ? buy : sell)(g, gd, all);
      }
      if (inp.pressed('KeyH')) repair(g, all);
      if (inp.pressed('KeyT')) repairThrusters(g);
      if (inp.pressed('Escape')) return 'undock';
      return null;
    },
  };
})(window.NWH);
