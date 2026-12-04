// Capital ships and carriers: the giants of deep strange space.
// A capital ship is a huge, slow version of its faction's hull with 2-4 station-style guns and an escort.
// A carrier has one gun and launches fighters while it's in a fight. Both obey the usual faction rules.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];
  const CLASS = { capital: ['Dreadnought', 'Battleship', 'Cruiser', 'Monitor'], carrier: ['Carrier', 'Mothership', 'Hive Carrier'] };

  N.makeCapital = function (g, f, x, y, kind) {
    const C = S().capitals, rng = g.rng;
    const r = rng.range(62, 82);
    const hull = N.makeHull(N.makeRng(f.hullSeed + 3 * 7919), r); // same family look as the faction's ships, just huge
    const hp = kind === 'carrier' ? rng.range(C.carrierHull[0], C.carrierHull[1]) : rng.range(C.hull[0], C.hull[1]);
    const e = N.makeShipOf(g, f, x, y, 2);
    Object.assign(e, {
      capital: kind, r,
      shape: hull.pts, details: hull.details,
      name: `${f.short} ${pick(rng, CLASS[kind])}`,
      hp, maxHp: hp,
      turn: 0.45, accel: 28, maxSpeed: C.speed * rng.range(0.85, 1.15),
      preferRange: 450, skill: 0.6,
      fighterT: rng.range(3, 6), fighters: [],
    });
    // Its guns: mounts along the hull, each a station-style turret that aims on its own.
    const n = kind === 'carrier' ? 1 : rng.int(C.guns[0], C.guns[1]);
    e.mounts = [];
    for (let i = 0; i < n; i++) {
      const along = n === 1 ? 0.1 : 0.55 - (1.1 * i) / (n - 1);
      e.mounts.push({
        lx: r * along, ly: r * 0.32 * (i % 2 ? 1 : -1),
        x, y, vx: 0, vy: 0, r: 8,
        faction: f, name: e.name, damageScale: C.gunDamageScale,
        turret: N.makeTurret(rng), target: null, angryAtPlayer: false,
        ship: e,
      });
    }
    return e;
  };

  // Each frame, after the ship's own movement: guns ride along and fight; carriers launch fighters.
  N.updateCapital = function (e, g, dt) {
    const c = Math.cos(e.angle), s = Math.sin(e.angle);
    const angry = N.hostileToPlayer(e);
    for (const m of e.mounts) {
      m.x = e.x + c * m.lx - s * m.ly;
      m.y = e.y + s * m.lx + c * m.ly;
      m.vx = e.vx; m.vy = e.vy;
      m.angryAtPlayer = angry;
      N.updateTurret(g, m, dt);
    }
    if (e.capital !== 'carrier') return;
    // Fighters: launched while there's something to fight (you, if it's hostile; or its enemies).
    e.fighters = e.fighters.filter((f) => !f.dead);
    const C = S().capitals;
    const fighting = (angry && g.alive && Math.hypot(g.ship.x - e.x, g.ship.y - e.y) < 1100) ||
      g.enemies.some((o) => !o.dead && N.atWar(e.faction, o.faction) && Math.hypot(o.x - e.x, o.y - e.y) < 900);
    e.fighterT -= dt;
    if (fighting && e.fighterT <= 0 && e.fighters.length < C.maxFighters) {
      e.fighterT = C.fighterEvery * g.rng.range(0.8, 1.2);
      const a = e.angle + Math.PI + g.rng.range(-0.6, 0.6);
      const f = N.makeShipOf(g, e.faction, e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, 0, e.group);
      f.vx = e.vx + Math.cos(a) * 120;
      f.vy = e.vy + Math.sin(a) * 120;
      f.angle = a;
      f.name = `${e.faction.short} Fighter`;
      f.seen = true;
      if (angry) { f.angry = true; f.revenge = g.ship; }
      e.fighters.push(f);
      g.enemies.push(f);
      if (!e.launchedOnce && Math.abs(e.x - g.ship.x) < N.view.w && Math.abs(e.y - g.ship.y) < N.view.h) {
        e.launchedOnce = true;
        g.say(`THE ${e.name.toUpperCase()} IS LAUNCHING FIGHTERS!`, angry ? N.COLORS.red : e.color);
      }
    }
  };
})(window.NWH);
