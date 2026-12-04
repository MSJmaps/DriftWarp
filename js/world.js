// The world: making asteroids and cargo pods, and the "director" that
// decides when the next encounter appears ahead of you.
(function (N) {
  const S = () => window.SETTINGS;
  const C = N.COLORS;

  N.makeAsteroid = function (rng, x, y, size, kind, vx, vy) {
    const r = S().asteroids.sizes[size] * rng.range(0.85, 1.15);
    const n = rng.int(8, 13);
    const verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.15, 0.15);
      const rr = r * rng.range(0.7, 1.1);
      verts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const a = {
      x, y, vx, vy, r, size, kind, verts,
      angle: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.8, 0.8) * (1 + size * 0.5),
    };
    if (kind === 'shape') N.dressShape(rng, a); // a strange 3D shape (shapes.js)
    return a;
  };

  // Wreckage: a hull outline broken into tumbling pieces that drift along together.
  // shape: the hull's outline points (or none, to make up a hull); purely for looks, nothing collides with it.
  N.makeWreck = function (g, x, y, vx, vy, shape, color) {
    const rng = g.rng;
    const pts = shape || N.makeHull(rng, rng.range(20, 34)).pts;
    let i = 0;
    while (i < pts.length - 1) {
      const n = rng.int(2, 4), chunk = pts.slice(i, Math.min(pts.length, i + n + 1));
      i += n;
      if (chunk.length < 2) break;
      const cx = chunk.reduce((a, p) => a + p[0], 0) / chunk.length, cy = chunk.reduce((a, p) => a + p[1], 0) / chunk.length;
      const out = Math.atan2(cy, cx), push = rng.range(5, 25);
      g.debris.push({
        x: x + cx, y: y + cy,
        vx: vx + Math.cos(out) * push, vy: vy + Math.sin(out) * push,
        angle: 0, spin: rng.range(-0.7, 0.7),
        pts: chunk.map(([px, py]) => [px - cx, py - cy]),
        color: color || '#8a94a6',
      });
    }
  };

  N.makePod = function (rng, x, y, vx, vy, g) {
    const P = S().pods;
    const contents = {};
    const n = rng.int(P.itemsMin, P.itemsMax);
    for (let i = 0; i < n; i++) {
      let kind = N.weighted(rng, P.weights);
      if (g && N.scarce(g, kind)) { // this area is short of it: something else instead, if this is all the pod holds
        if (i > 0 || n > 1) continue;
        const rest = { ...P.weights }; delete rest[kind];
        kind = N.weighted(rng, rest);
      }
      const [lo, hi] = P.amounts[kind];
      contents[kind] = (contents[kind] || 0) + rng.int(lo, hi);
    }
    if (!Object.keys(contents).length) { // every item was skipped: leave the pod one of something else
      const rest = { ...P.weights }; if (g && g.short) delete rest[g.short.kind];
      const kind = N.weighted(rng, rest), [lo, hi] = P.amounts[kind];
      contents[kind] = rng.int(lo, hi);
    }
    return { x, y, vx, vy, r: 12, angle: rng.range(0, Math.PI * 2), spin: rng.range(-1, 1), contents };
  };

  // Where to put the next encounter: ahead of you if you're moving,
  // anywhere around you if you're sitting still (and then it drifts toward you).
  // How far it is from the ship to the edge of a box (half-width hx, half-height hy) going in direction dir.
  function toEdge(dir, hx, hy) {
    return Math.min(hx / Math.max(Math.abs(Math.cos(dir)), 1e-6), hy / Math.max(Math.abs(Math.sin(dir)), 1e-6));
  }

  // Where to put the next encounter: just past the edge of the screen, ahead of you if you're moving
  // (and then it drifts toward you if you're slow). Always inside the remembered area, so it isn't forgotten.
  function placeAhead(g, eventRadius, near) {
    const ship = g.ship, rng = g.rng;
    if (near === 'here') {
      return { cx: ship.x, cy: ship.y, dvx: rng.range(-15, 15), dvy: rng.range(-15, 15) };
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    const W = N.view.w, H = N.view.h, keep = S().space.rememberScreens;
    const moving = speed > 120;
    let dir, dist;
    if (near) {
      dir = rng.range(0, Math.PI * 2);
      dist = toEdge(dir, W / 2, H / 2) * 0.9 + eventRadius * 0.5;
    } else {
      dir = moving ? Math.atan2(ship.vy, ship.vx) + rng.range(-0.45, 0.45) : rng.range(0, Math.PI * 2);
      const screenEdge = toEdge(dir, W / 2, H / 2);
      dist = moving
        ? screenEdge + eventRadius + 150 + Math.min(speed, S().ship.maxSpeed) * 0.8
        : screenEdge + eventRadius * 0.6;
    }
    dist = Math.max(0, Math.min(dist, toEdge(dir, keep * W / 2, keep * H / 2) - eventRadius - 50));
    let dvx = rng.range(-20, 20), dvy = rng.range(-20, 20);
    if (!near && !moving) {
      const drift = rng.range(40, 80);
      dvx = -Math.cos(dir) * drift;
      dvy = -Math.sin(dir) * drift;
    }
    return { cx: ship.x + Math.cos(dir) * dist, cy: ship.y + Math.sin(dir) * dist, dvx, dvy };
  }

  function scatter(rng, p, radius) {
    const a = rng.range(0, Math.PI * 2);
    const d = radius * Math.sqrt(rng());
    return [p.cx + Math.cos(a) * d, p.cy + Math.sin(a) * d];
  }

  // How far an object reaches from its centre (so we can keep all of it off screen when it arrives).
  function reach(o) {
    if (o.kind === 'monster') {
      if (o.segments) return o.r + o.segments.length * o.gap;
      if (o.type === 'kit') return o.r * 2.5;
      return o.r * (o.type === 'leviathan' ? 3 : o.type === 'jelly' ? 2.5 : 1.5);
    }
    if (o.turret) return o.r + 30;
    if (o.pts) return 40; // wreckage
    if (o.core) return 120; // a gravity well's bright centre
    return (o.r || 15) + 5;
  }

  // New arrivals should drift into view, never pop up on screen. Anything that would start on screen is
  // pushed straight out from the ship until it's just past the edge.
  function pushOffscreen(g, o) {
    const s = g.ship, hw = N.view.w / 2, hh = N.view.h / 2, m = reach(o);
    let dx = o.x - s.x, dy = o.y - s.y;
    if (Math.abs(dx) >= hw + m || Math.abs(dy) >= hh + m) return;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dx = 1;
    const k = Math.min((hw + m) / Math.max(Math.abs(dx), 1e-6), (hh + m) / Math.max(Math.abs(dy), 1e-6)) * 1.02;
    const nx = s.x + dx * k, ny = s.y + dy * k, ox = nx - o.x, oy = ny - o.y;
    o.x = nx; o.y = ny;
    if (o.segments) for (const sg of o.segments) { sg.x += ox; sg.y += oy; }
    if (o.turret) for (const e of g.enemies) if (e.parked === o) { e.x += ox; e.y += oy; }
  }

  const LISTS = ['asteroids', 'pods', 'enemies', 'monsters', 'debris', 'stations', 'vortices'];

  function spawnEvent(g, type, near) {
    if (near !== false) return spawnEventHere(g, type, near); // the start of a run and warp arrivals may appear in view
    const before = LISTS.map((k) => g[k].length);
    spawnEventHere(g, type, near);
    LISTS.forEach((k, i) => { for (let j = before[i]; j < g[k].length; j++) if (!g[k][j].parked) pushOffscreen(g, g[k][j]); });
  }

  function spawnEventHere(g, type, near) {
    const A = S().asteroids, rng = g.rng;
    if (type === 'field' || type === 'iceField') {
      const radius = rng.range(300, 550);
      const p = placeAhead(g, radius, near);
      const count = rng.int(A.fieldMin, A.fieldMax);
      const ice = type === 'iceField' ? 0.8 : A.iceChance;
      for (let i = 0; i < count; i++) {
        const [x, y] = scatter(rng, p, radius);
        if (near === 'here' && Math.hypot(x - g.ship.x, y - g.ship.y) < 120) continue; // don't spawn on top of the ship
        const size = rng.chance(0.45) ? 0 : rng.chance(0.6) ? 1 : 2;
        const kind = N.rockOrShape(g, rng, rng.chance(ice) ? 'ice' : 'rock'); // strange space: some are shapes
        g.asteroids.push(N.chargeShape(g, rng, N.makeAsteroid(rng, x, y, size, kind,
          p.dvx + rng.range(-25, 25), p.dvy + rng.range(-25, 25))));
      }
    } else if (type === 'lone') {
      const p = placeAhead(g, 150, near);
      const count = rng.int(1, 3);
      for (let i = 0; i < count; i++) {
        const [x, y] = scatter(rng, p, 150);
        const kind = N.rockOrShape(g, rng, rng.chance(A.iceChance) ? 'ice' : 'rock');
        g.asteroids.push(N.chargeShape(g, rng, N.makeAsteroid(rng, x, y, rng.chance(0.7) ? 0 : 1, kind,
          p.dvx + rng.range(-50, 50), p.dvy + rng.range(-50, 50))));
      }
    } else if (type === 'derelict') {
      const p = placeAhead(g, 300, near);
      const pods = rng.int(1, 3); // 1, 2 or 3, equally likely
      for (let i = 0; i < pods; i++) {
        const [x, y] = scatter(rng, p, 120);
        g.pods.push(N.makePod(rng, x, y, p.dvx + rng.range(-10, 10), p.dvy + rng.range(-10, 10), g));
      }
      // ...and what's left of the ship that was carrying them, drifting the same way.
      N.makeWreck(g, p.cx, p.cy, p.dvx, p.dvy);
      if (rng.chance(0.4)) N.makeWreck(g, p.cx + rng.range(-80, 80), p.cy + rng.range(-80, 80), p.dvx, p.dvy);
      const rocks = rng.int(0, 4);
      for (let i = 0; i < rocks; i++) {
        const [x, y] = scatter(rng, p, 300);
        g.asteroids.push(N.chargeShape(g, rng, N.makeAsteroid(rng, x, y, rng.int(0, 2), N.rockOrShape(g, rng, 'rock'),
          p.dvx + rng.range(-25, 25), p.dvy + rng.range(-25, 25))));
      }
    } else if (type === 'traffic' || type === 'hunters') {
      // Ships going about their business (or, rarely, hunting you).
      const f = g.forceFaction || N.pickFaction(g, type === 'hunters'); // (a job's targets: missions.js)
      const p = placeAhead(g, 250, near);
      const group = 'g' + Math.floor(rng() * 1e9);
      const n = f.activity === 'trade' ? 1 : rng.int(1, 3);
      const heading = rng.range(0, Math.PI * 2);
      for (let i = 0; i < n; i++) {
        const [x, y] = scatter(rng, p, 160);
        const e = N.makeShipOf(g, f, x, y, undefined, group);
        e.angle = heading;
        e.vx = p.dvx + Math.cos(heading) * 40;
        e.vy = p.dvy + Math.sin(heading) * 40;
        g.enemies.push(e);
      }
      if (f.activity === 'trade' && rng.chance(0.5)) { // a small escort of the same faction rides along
        const [x, y] = scatter(rng, p, 200);
        const e = N.makeShipOf(g, f, x, y, 0, group);
        e.angle = heading; e.vx = Math.cos(heading) * 40; e.vy = Math.sin(heading) * 40;
        g.enemies.push(e);
      }
      if (f.activity === 'mineIce' || f.activity === 'mineRock') { // something for them to mine
        const count = rng.int(4, 8);
        for (let i = 0; i < count; i++) {
          const [x, y] = scatter(rng, p, 420);
          g.asteroids.push(N.makeAsteroid(rng, x, y, rng.int(0, 1), f.activity === 'mineIce' ? 'ice' : 'rock',
            p.dvx + rng.range(-20, 20), p.dvy + rng.range(-20, 20)));
        }
      }
    } else if (type === 'skirmish') {
      // Two factions at war, already fighting when you arrive.
      const fighters = g.factions.filter((f) => f.temper !== 'timid' && !f.retired);
      const a = fighters.length && rng.chance(0.7) ? fighters[rng.int(0, fighters.length - 1)] : N.makeFaction(g, false, 'wary');
      let b = fighters.find((f) => f !== a && N.atWar(a, f));
      if (!b) { const h = rng.chance(0.25); b = N.makeFaction(g, h, h ? 'hostile' : 'wary'); N.declareWar(a, b); }
      const p = placeAhead(g, 300, near);
      const ga = 'g' + Math.floor(rng() * 1e9), gb = 'g' + Math.floor(rng() * 1e9);
      const sideA = [], sideB = [];
      for (let i = 0; i < rng.int(1, 2); i++) { const [x, y] = scatter(rng, p, 150); sideA.push(N.makeShipOf(g, a, x - 150, y, undefined, ga)); }
      for (let i = 0; i < rng.int(1, 2); i++) { const [x, y] = scatter(rng, p, 150); sideB.push(N.makeShipOf(g, b, x + 150, y, undefined, gb)); }
      sideA.forEach((e, i) => { e.target = e.revenge = sideB[i % sideB.length]; e.think = 2; });
      sideB.forEach((e, i) => { e.target = e.revenge = sideA[i % sideA.length]; e.think = 2; });
      g.enemies.push(...sideA, ...sideB);
    } else if (type === 'swarm') {
      const p = placeAhead(g, 100, near);
      for (const m of N.makeSwarm(g, p.cx, p.cy)) { m.vx = p.dvx; m.vy = p.dvy; g.monsters.push(m); }
    } else if (type === 'serpent') {
      const p = placeAhead(g, 150, near);
      const m = N.makeSerpent(g, p.cx, p.cy);
      m.vx = p.dvx; m.vy = p.dvy;
      g.monsters.push(m);
    } else if (type === 'jelly') {
      const p = placeAhead(g, 200, near);
      for (let i = 0; i < rng.int(1, 3); i++) {
        const [x, y] = scatter(rng, p, 150);
        const m = N.makeJelly(g, x, y);
        m.vx = p.dvx * 0.5; m.vy = p.dvy * 0.5;
        g.monsters.push(m);
      }
    } else if (type === 'leviathan') { // a leviathan passing through; it leaves stations alone
      const p = placeAhead(g, 200, near);
      g.monsters.push(N.makeLeviathan(g, p.cx, p.cy));
    } else if (type === 'siege') { // a leviathan coming for one particular station (see stations.siegeChance)
      const st = g.siegeFor;
      const p = placeAhead(g, 200, near);
      const m = N.makeLeviathan(g, p.cx, p.cy);
      m.prey = st;
      g.say(`SENSORS: SOMETHING ENORMOUS IS HEADING FOR THE ${st.name.toUpperCase()}`, C.red);
      g.monsters.push(m);
    } else if (type === 'capital' || type === 'carrier') { // deep strange space: a giant and its escort
      const C = S().capitals;
      const f = N.pickFaction(g, rng.chance(0.3));
      const p = placeAhead(g, 320, near);
      const big = N.makeCapital(g, f, p.cx, p.cy, type);
      const heading = rng.range(0, Math.PI * 2);
      big.angle = heading; big.vx = Math.cos(heading) * 25; big.vy = Math.sin(heading) * 25;
      g.enemies.push(big);
      for (let i = 0; i < rng.int(C.escorts[0], C.escorts[1]); i++) {
        const [x, y] = scatter(rng, p, 260);
        const e = N.makeShipOf(g, f, x, y, rng.chance(0.6) ? 0 : 1, big.group);
        e.escortOf = big;
        e.angle = heading; e.vx = big.vx; e.vy = big.vy;
        e.escortSlot = i;
        g.enemies.push(e);
      }
    } else if (type === 'creature') {
      const sp = g.forceSpecies || N.pickSpecies(g, rng); // (a job's targets: missions.js)
      const p = placeAhead(g, 150, near);
      for (const m of N.spawnSpecies(g, sp, p.cx, p.cy, p.dvx, p.dvy)) g.monsters.push(m);
    } else if (type === 'hatch') { // a big rock with something inside: an old one nearby, or a new one drifting in
      const s = g.ship;
      let a = g.asteroids.find((o) => !o.dead && o.size === 0 && !o.cocoon && o.kind !== 'ice' && o.kind !== 'shape' && Math.hypot(o.x - s.x, o.y - s.y) < N.view.w);
      if (!a) {
        const p = placeAhead(g, 100, near);
        a = N.makeAsteroid(rng, p.cx, p.cy, 0, g.strange >= S().strangeness.crystalsFrom && rng.chance(0.3) ? 'crystal' : 'rock', p.dvx, p.dvy);
        g.asteroids.push(a);
      }
      a.cocoon = { sp: N.pickSpecies(g, rng), awake: false, wait: rng.range(0.5, 3), shake: 0 };
    } else if (type === 'crystals') { // strange space: violet crystal rocks, rich in rare earths
      const radius = rng.range(250, 450);
      const p = placeAhead(g, radius, near);
      for (let i = 0; i < rng.int(6, 12); i++) {
        const [x, y] = scatter(rng, p, radius);
        g.asteroids.push(N.makeAsteroid(rng, x, y, rng.chance(0.4) ? 0 : 1, 'crystal', p.dvx + rng.range(-15, 15), p.dvy + rng.range(-15, 15)));
      }
    } else if (type === 'hulk') { // a dead capital ship, drifting: bring what its reactor needs and it's yours
      const p = placeAhead(g, 220, near);
      g.hulks = g.hulks || [];
      g.hulks.push(N.makeHulk(g, p.cx, p.cy, p.dvx * 0.3, p.dvy * 0.3));
    } else if (type === 'vortex') { // stranger still: a gravity well
      const p = placeAhead(g, 360, near);
      g.vortices.push(N.makeVortex(g, p.cx, p.cy, p.dvx * 0.3, p.dvy * 0.3));
    }
  }

  // Pockets: somewhere wrong that a warp jump can drop you (main.js doWarp, settings warp.pockets).
  // The ones listed here only ever have these encounters. 'noStations' and 'hated' have everything
  // (no stations in 'noStations'; in 'hated' everyone is hostile to you, see N.hated).
  const POCKETS = {
    void: [],                                                    // nothing at all, ever
    leviathans: ['leviathan'],
    monsters: ['swarm', 'serpent', 'jelly', 'creature', 'leviathan'],
    rocks: ['field', 'lone', 'iceField', 'crystals'],            // no life of any kind
  };
  N.pocketAllows = (g, type) => { const list = g.pocket && POCKETS[g.pocket]; return !list || list.includes(type); };
  const pocketHasStations = (g) => !g.pocket || g.pocket === 'hated';

  function pickEvent(g) {
    const D = S().director, E = S().enemies;
    const weights = { ...D.eventWeights };
    if (g.enemies.length >= E.maxActive) { delete weights.traffic; delete weights.hunters; delete weights.skirmish; }
    if (g.monsters.length >= S().monsters.max) { delete weights.swarm; delete weights.serpent; delete weights.jelly; delete weights.leviathan; delete weights.creature; delete weights.hatch; }
    const levs = g.monsters.filter((m) => m.type === 'leviathan' && !m.dead).length;
    if (levs >= (g.pocket === 'leviathans' ? 2 : 1)) delete weights.leviathan;
    if (g.short && g.short.kind === 'water') weights.iceField *= 1 - g.short.cut; // short of water: fewer ice fields
    // Strange space: more monsters, and things you won't find anywhere else.
    const X = S().strangeness, sx = g.strange || 0;
    for (const k of ['swarm', 'serpent', 'jelly', 'leviathan', 'creature', 'hatch']) if (weights[k]) weights[k] *= 1 + X.monsterBoost * sx;
    if (sx >= X.crystalsFrom) weights.crystals = 0.12 * sx;
    if (sx >= X.vortexFrom && !g.vortices.length) weights.vortex = 0.06 * sx;
    const CP = S().capitals;
    if (sx >= CP.from && !g.enemies.some((e) => e.capital)) {
      const w = CP.weight * (1 + 3 * (sx - CP.from) / (1 - CP.from)); // rarer at 'weird', commoner at 'impossible'
      weights.capital = w;
      weights.carrier = w * 0.7;
    }
    // Impossible space, Unstable or Terrifying: now and then a dead capital ship drifts by (flagship.js).
    if (N.strangeLevel(g) >= 4 && N.capitalAllowed() && !g.ship.design.capital && !(g.hulks || []).length) weights.hulk = S().flagship.derelictWeight;
    for (const k in weights) if (!N.pocketAllows(g, k) || !(weights[k] > 0)) delete weights[k];
    return Object.keys(weights).length ? N.weighted(g.rng, weights) : null;
  }

  // ---------------- long-range sensors (B) ----------------
  // A quick look (the user's design, revised): the marker shows a heading for a couple of seconds, then fades. It
  // points at the nearest station still out there, friendly or not, and never says which. If none is, the next one
  // the director places (on its usual timing, never sooner) goes on that heading, with the usual odds of being
  // hostile. (The first version promised a friendly one: the user called that an exploit and took it out.)
  N.scanForStation = function (g) {
    const s = g.ship, C2 = N.COLORS;
    N.audio.scan();
    if (!pocketHasStations(g)) { g.beacon = null; g.say('LONG-RANGE SENSORS: NO STATIONS IN RANGE.', C2.dim); return; }
    let near = null, nd = Infinity; // the nearest station still out there (even one you've passed)
    for (const st of g.stations) {
      if (st.gone) continue;
      const d = Math.hypot(st.x - s.x, st.y - s.y);
      if (d < nd) { nd = d; near = st; }
    }
    if (near) g.beacon = { st: near };
    else if (!g.beacon || g.beacon.st) {
      const speed = Math.hypot(s.vx, s.vy);
      g.beacon = { angle: speed > 60 ? Math.atan2(s.vy, s.vx) + g.rng.range(-1.2, 1.2) : g.rng.range(0, Math.PI * 2) };
    }
    g.beacon.shownT = g.time; // the marker shows for a moment, then fades (draw.js)
    g.say(near ? 'LONG-RANGE SENSORS: A STATION. HEADING MARKED.' : 'LONG-RANGE SENSORS: A STATION, A LONG WAY OFF. HEADING MARKED.', C2.green);
  };

  N.director = {
    spawn: spawnEvent, // spawn(g, type, near) where near is false, true or 'here'
    siege(g, st) { g.siegeFor = st; spawnEvent(g, 'siege', false); g.siegeFor = null; },
    start(g) {
      const T = S().stations;
      g.dir = { quiet: 0, next: S().director.minQuietSeconds, empty: 0, stationT: 0, nextStation: g.rng.range(T.firstSeconds[0], T.firstSeconds[1]) };
      spawnEvent(g, 'field', true); // something to do right away
    },
    update(g, dt) {
      const d = g.dir, D = S().director, s = g.ship, T = S().stations;
      d.quiet += dt;
      // Camping: hang around one station too long and word gets out.
      const CP = S().camping;
      const home = g.stations.find((st) => !st.gone && Math.hypot(st.x - s.x, st.y - s.y) < st.r + CP.radius);
      g.campT = home ? (g.campT || 0) + dt : Math.max(0, (g.campT || 0) - dt * 2);
      if (home && g.campT > CP.graceSeconds) {
        d.campClock = (d.campClock || 0) + dt;
        const k = Math.min(1, (g.campT - CP.graceSeconds) / CP.rampSeconds);
        const gap = CP.firstGapSeconds + (CP.minGapSeconds - CP.firstGapSeconds) * k;
        if (d.campClock >= gap) {
          d.campClock = 0;
          if (g.campWarned !== home) {
            g.campWarned = home;
            g.say(`SENSORS: ALL THAT TIME AROUND THE ${home.name.toUpperCase()} HAS DRAWN ATTENTION. THINGS ARE COMING.`, C.red);
          }
          const kinds = ['hunters', 'hunters', 'swarm', 'serpent'];
          if (g.enemies.length < S().enemies.maxActive + 3 && g.monsters.length < S().monsters.max) spawnEvent(g, kinds[g.rng.int(0, kinds.length - 1)], false);
        }
      } else {
        d.campClock = 0;
      }
      const bc = g.beacon;
      if (bc && bc.st && (bc.st.gone || (Math.abs(bc.st.x - s.x) < N.view.w / 2 && Math.abs(bc.st.y - s.y) < N.view.h / 2))) g.beacon = null; // there it is
      d.stationT += dt;
      if (d.stationT >= d.nextStation) {
        // A station that's only still remembered for the sensors (out past ordinary space) doesn't hold up the next.
        const kx = (S().space.rememberScreens * N.view.w) / 2, ky = (S().space.rememberScreens * N.view.h) / 2;
        const around = g.stations.some((st) => !st.gone && Math.abs(st.x - s.x) < kx && Math.abs(st.y - s.y) < ky);
        if (!around && pocketHasStations(g)) {
          const size = N.stationSize(g); // stranger space: sometimes a complex of several modules
          const R = (size > 1 ? N.complexRadius(size) : T.radius) + 120, b = g.beacon && !g.beacon.st ? g.beacon : null;
          let p = placeAhead(g, R, false);
          if (b) { // the one your sensors found: on that heading, just out of sight
            const D = toEdge(b.angle, N.view.w / 2, N.view.h / 2) + R + 200;
            p = { cx: s.x + Math.cos(b.angle) * D, cy: s.y + Math.sin(b.angle) * D };
          }
          const st = N.makeStation(g, p.cx, p.cy, size); // (the usual odds of being hostile, heading or not)
          g.stations.push(st);
          pushOffscreen(g, st);
          if (b) b.st = st;
        }
        d.stationT = 0;
        d.nextStation = g.rng.range(T.everySeconds[0], T.everySeconds[1]);
      }
      // How long has the screen been empty?
      const hw = N.view.w / 2, hh = N.view.h / 2;
      const visible = (o) => Math.abs(o.x - s.x) < hw + o.r && Math.abs(o.y - s.y) < hh + o.r;
      if (g.asteroids.some(visible) || g.pods.some(visible) || g.enemies.some(visible) || g.monsters.some(visible)) d.empty = 0;
      else d.empty += dt;
      const crowded = g.asteroids.length >= D.maxRocks;
      if ((d.quiet >= d.next && !crowded) || d.empty >= D.maxEmptySeconds) {
        const type = pickEvent(g);
        if (type) spawnEvent(g, type, false);
        d.quiet = 0;
        d.empty = -6; // give it a few seconds to drift into view
        const t = g.rng();
        d.next = D.minQuietSeconds + (D.maxQuietSeconds - D.minQuietSeconds) * t * t; // short gaps more common
      }
    },
  };
})(window.NWH);
