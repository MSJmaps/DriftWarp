// Drones (the user's design). Little craft that ride in your ship until you send them out (R), and come home
// when you call them back (R again). Three sorts:
//   exploding: Spark, Burster and Havoc (small, medium, big blast). They wait beside you until a foe comes in
//              range, then dive at it and blow up.
//   Gun Drone: circles near you firing ordinary Pulse Blaster shots at foes. Out of shots it just circles; call it
//              home and it recharges (minutes of play). Enemy fire can shoot it down.
//   Guard Drone: circles close and throws itself in front of shots coming at you, until it's taken too many.
// Like your mines, they tell friend from foe (N.mineFoe): never your wingmen, ships that leave you alone, or the
// monster that's adopted you. Sold by some stations and trade ships, one kind each (D on the trade screen).
(function (N) {
  const S = () => window.SETTINGS;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const MINE = { owner: 'player' }; // asks N.mineFoe the question the player's own mines ask
  N.DRONE_ORDER = ['spark', 'burst', 'havoc', 'gun', 'guard'];

  const T = (type) => S().drones.types[type];
  N.dronesAboard = (s) => Object.values(s.drones || {}).reduce((a, b) => a + b, 0);
  N.dronesAll = (s) => { // what you own: in the bay and out flying (for saving and counting)
    const all = { ...(s.drones || {}) };
    for (const d of s.droneOut || []) all[d.type] = (all[d.type] || 0) + 1;
    return all;
  };
  const owned = (s) => N.dronesAboard(s) + (s.droneOut || []).length;

  // Back in the bay. A Gun Drone that's fired off some of its shots needs time to recharge (s.droneCharge: seconds
  // left, one entry per drone still charging).
  function land(s, d) {
    s.drones[d.type] = (s.drones[d.type] || 0) + 1;
    const D = T(d.type);
    if (D.kind === 'gun' && d.shots < D.shots) (s.droneCharge = s.droneCharge || []).push(D.rechargeSeconds * (1 - d.shots / D.shots));
  }
  // What needs charging, counting the ones out flying (for saving).
  N.droneChargeAll = (s) => [...(s.droneCharge || []),
    ...(s.droneOut || []).filter((d) => T(d.type).kind === 'gun' && d.shots < T(d.type).shots).map((d) => T(d.type).rechargeSeconds * (1 - d.shots / T(d.type).shots))];
  N.dronesCharging = (s) => (s.droneCharge || []).length;

  // ---------------- out and back ----------------
  N.toggleDrones = function (g) {
    const s = g.ship;
    s.droneOut = s.droneOut || [];
    if (s.droneOut.some((d) => !d.home)) { // call them back
      for (const d of s.droneOut) d.home = true;
      g.say('DRONES: COMING HOME', N.COLORS.dim);
      N.audio.dronesIn();
      return;
    }
    if (!N.dronesAboard(s)) { g.say('NO DRONES ON BOARD', N.COLORS.dim); N.audio.empty(); return; }
    const charging = N.dronesCharging(s);
    if (N.dronesAboard(s) <= charging) { g.say('GUN DRONES STILL CHARGING', N.COLORS.dim); N.audio.empty(); return; }
    const words = [];
    let i = 0;
    for (const type of N.DRONE_ORDER) {
      const keep = type === 'gun' ? charging : 0; // the ones still charging stay aboard
      const n = Math.max(0, ((s.drones && s.drones[type]) || 0) - keep);
      if (!n) continue;
      words.push(`${n} ${T(type).short}`);
      for (let k = 0; k < n; k++, i++) {
        const a = s.angle + Math.PI + (i - 2) * 0.5;
        s.droneOut.push({
          type, x: s.x + Math.cos(a) * (s.r + 6), y: s.y + Math.sin(a) * (s.r + 6),
          vx: s.vx + Math.cos(a) * 120, vy: s.vy + Math.sin(a) * 120,
          phase: a, cool: 0.5 + i * 0.15, shots: T(type).shots || 0, hits: T(type).hits || 0, hull: T(type).hull || 0, home: false, flash: 0,
        });
      }
      s.drones[type] = keep;
    }
    g.say(`DRONES OUT: ${words.join(', ').toUpperCase()}`, '#9ad7ff');
    N.audio.dronesOut();
  };

  // Everything out comes straight home (a warp, a new ship).
  N.dronesHome = function (s) {
    for (const d of s.droneOut || []) land(s, d);
    s.droneOut = [];
  };

  // ---------------- flying ----------------
  function steer(d, tvx, tvy, max, k, dt) {
    const sp = Math.hypot(tvx, tvy);
    if (sp > max) { tvx *= max / sp; tvy *= max / sp; }
    const f = Math.min(1, k * dt);
    d.vx += (tvx - d.vx) * f; d.vy += (tvy - d.vy) * f;
  }
  // Circle the ship at radius R.
  function orbit(d, s, R, spin, dt) {
    d.phase += spin * dt;
    const px = s.x + Math.cos(d.phase) * R, py = s.y + Math.sin(d.phase) * R;
    steer(d, s.vx + (px - d.x) * 4, s.vy + (py - d.y) * 4, S().drones.speed * 1.6, 8, dt);
  }
  // The nearest foe within reach of a point.
  function nearestFoe(g, x, y, reach) {
    let best = null, bd = reach;
    const consider = (o) => {
      if (o.dead || !N.mineFoe(g, MINE, o)) return;
      const d = Math.hypot(o.x - x, o.y - y) - (o.r || 0);
      if (d < bd) { bd = d; best = o; }
    };
    for (const e of g.enemies) consider(e);
    for (const m of g.monsters) consider(m);
    return best;
  }

  function blowUp(g, d) {
    const D = T(d.type), K = N.combat;
    d.spent = true;
    K.explode(g, d.x, d.y, D.blast * 0.7, D.color);
    K.explode(g, d.x, d.y, D.blast * 0.35, N.COLORS.white);
    if (d.type === 'havoc') N.audio.mineBlast(); else N.audio.boom(d.type === 'burst' ? 1 : 2);
    for (const e of g.enemies) if (!e.dead && N.mineFoe(g, MINE, e) && dist(e, d) < D.blast + e.r) K.damageEnemy(g, e, D.damage, 'player');
    for (const m of g.monsters) if (!m.dead && N.mineFoe(g, MINE, m) && dist(m, d) < D.blast + m.r) N.damageMonster(g, m, D.damage, 'player');
    for (const a of g.asteroids) if (!a.dead && dist(a, d) < D.blast * 0.6 + a.r) K.breakAsteroid(g, a, 0, 0);
  }

  N.updateDrones = function (g, dt) {
    const s = g.ship, DS = S().drones;
    if (s.droneCharge && s.droneCharge.length) { // Gun Drones recharging in the bay (play time only)
      const before = s.droneCharge.length;
      s.droneCharge = s.droneCharge.map((t) => t - dt).filter((t) => t > 0);
      if (s.droneCharge.length < before) {
        g.say(s.droneCharge.length ? `GUN DRONE CHARGED. ${s.droneCharge.length} STILL CHARGING.` : 'GUN DRONES CHARGED AND READY.', '#66e0ff');
        N.audio.pickup();
      }
    }
    if (!s.droneOut || !s.droneOut.length) return;
    for (const d of s.droneOut) {
      const D = T(d.type);
      d.flash = Math.max(0, d.flash - dt);
      d.cool -= dt;
      if (d.home || !g.alive) { // back aboard
        const dx = s.x - d.x, dy = s.y - d.y, dd = Math.hypot(dx, dy) || 1;
        steer(d, s.vx + (dx / dd) * DS.speed * 1.4, s.vy + (dy / dd) * DS.speed * 1.4, DS.speed * 3, 6, dt);
        if (dd < s.r + 8) { d.docked = true; land(s, d); }
      } else if (D.kind === 'boom') { // wait beside you; dive at a foe that comes in range
        const t = nearestFoe(g, s.x, s.y, DS.seekRange);
        if (t) {
          const dx = t.x - d.x, dy = t.y - d.y, dd = Math.hypot(dx, dy) || 1;
          steer(d, (t.vx || 0) + (dx / dd) * DS.speed, (t.vy || 0) + (dy / dd) * DS.speed, DS.speed * 2.5, 6, dt);
          if (dd < (t.r || 10) + 8) blowUp(g, d);
        } else orbit(d, s, s.r + 40, 1.2, dt);
      } else if (D.kind === 'gun') { // circle and shoot
        orbit(d, s, s.r + 60, 0.9, dt);
        const t = nearestFoe(g, d.x, d.y, DS.gunRange);
        if (t && d.cool <= 0 && d.shots > 0) {
          const lead = dist(t, d) / DS.shotSpeed;
          const a = Math.atan2(t.y + (t.vy || 0) * lead - d.y, t.x + (t.vx || 0) * lead - d.x);
          g.bullets.push({
            x: d.x, y: d.y, bvx: d.vx + Math.cos(a) * DS.shotSpeed, bvy: d.vy + Math.sin(a) * DS.shotSpeed, vx: 0, vy: 0,
            life: DS.gunRange / DS.shotSpeed + 0.2, age: 0, owner: 'player', shooter: null, shooterName: D.name,
            iff: true, // only hurts foes (main.js), like your mines
            hitsPlayer: false, damage: S().gun.damage, proj: 'bolt', r: 2, pierce: 0, color: D.color,
          });
          d.shots--; d.cool = DS.gunCooldown;
          N.audio.droneShot();
          if (d.shots <= 0) g.say('GUN DRONE OUT OF SHOTS', N.COLORS.dim); // it keeps circling until you call it home
        }
        for (const b of g.bullets) { // enemy fire can bring it down
          if (b.life <= 0 || b.owner === 'player') continue;
          const bs = Math.hypot(b.vx || b.bvx || 0, b.vy || b.bvy || 0);
          if (dist(b, d) > (b.r || 3) + 5 + bs * dt * 0.5) continue;
          b.life = 0;
          d.hull -= b.damage * (b.owner === 'monster' ? S().monsters.damageScale : S().enemies.damageScale);
          d.flash = 0.12;
          if (d.hull <= 0) { d.spent = true; g.say('GUN DRONE SHOT DOWN', N.COLORS.amber); N.combat.explode(g, d.x, d.y, 12, D.color); N.audio.boom(2); break; }
        }
      } else if (D.kind === 'guard') { // circle close; step into the path of shots that would hit you
        let best = null, bd = DS.guardReach;
        for (const b of g.bullets) {
          if (b.life <= 0 || b.owner === 'player' || (b.guard && b.guard !== d)) continue;
          const rx = s.x - b.x, ry = s.y - b.y, toShip = Math.hypot(rx, ry);
          if (toShip > DS.guardReach) continue;
          const vx = (b.vx || b.bvx || 0) - s.vx, vy = (b.vy || b.bvy || 0) - s.vy, v2 = vx * vx + vy * vy;
          if (v2 < 1) continue;
          const tc = (rx * vx + ry * vy) / v2; // when it passes closest to you
          if (tc <= 0) continue;               // already going away
          const miss = Math.hypot(rx - vx * tc, ry - vy * tc);
          if (miss > s.r + 14) continue;       // it won't hit you anyway
          if (toShip < bd) { bd = toShip; best = b; }
        }
        if (best) {
          best.guard = d;
          // Get between it and you: a little way out from your hull, on its side.
          const ux = (best.x - s.x) / (bd || 1), uy = (best.y - s.y) / (bd || 1), R = Math.min(bd, s.r + 22);
          const px = s.x + ux * R, py = s.y + uy * R;
          steer(d, s.vx + (px - d.x) * 12, s.vy + (py - d.y) * 12, DS.guardSpeed, 20, dt);
          const bs = Math.hypot(best.vx || best.bvx || 0, best.vy || best.bvy || 0);
          if (dist(best, d) < (best.r || 3) + 7 + bs * dt) { // took it (allowing for how far a fast shot moves in a frame)
            best.life = 0;
            d.hits--; d.flash = 0.15;
            N.audio.shieldHit();
            if (d.hits <= 0) { d.spent = true; g.say('GUARD DRONE DESTROYED', N.COLORS.amber); N.combat.explode(g, d.x, d.y, 10, D.color); }
          }
        } else orbit(d, s, s.r + 28, 2.2, dt);
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
    }
    s.droneOut = s.droneOut.filter((d) => !d.spent && !d.docked);
  };

  // ---------------- buying ----------------
  // A shop's drones: one kind, a few of them (stations and trade ships, not all of them).
  N.rollDroneStock = function (rng, isShip) {
    const DS = S().drones;
    if (!rng.chance(isShip ? DS.traderChance : DS.stationChance)) return null;
    const type = N.weighted(rng, DS.stockWeights);
    return { type, n: rng.int(DS.stock[0], DS.stock[1]) };
  };
  N.dronePrice = (st, type) => Math.round(T(type).price * (st.isShip ? S().hail.shipMarkup : (st.prices.upgrade || 1)) / 25) * 25;
  N.buyDrone = function (g) {
    const s = g.ship, st = g.docked, o = st.drones;
    if (!o || o.n <= 0) { g.tradeMsg = st.isShip ? "We don't carry drones." : 'No drones for sale here.'; return; }
    const D = T(o.type), p = N.dronePrice(st, o.type);
    if (owned(s) >= S().drones.max) { g.tradeMsg = `Your drone bay holds ${S().drones.max}. It's full.`; return; }
    if (s.credits < p) { g.tradeMsg = `A ${D.name} costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; if (N.missions && N.missions.broke) N.missions.broke(g, p); return; }
    s.credits -= p;
    o.n--;
    if (st.credits !== undefined) st.credits += p;
    s.drones = s.drones || {};
    s.drones[o.type] = (s.drones[o.type] || 0) + 1;
    g.tradeMsg = `Bought a ${D.name} for ${p.toLocaleString()} credits. ${owned(s)} of ${S().drones.max} in your bay. Press R in flight to send them out.`;
    N.audio.upgradeChime();
  };
})(window.NWH);
