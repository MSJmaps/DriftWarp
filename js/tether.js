// Tether ships: small craft that hook on behind you on a line (up to settings.tether.max, in a train).
//
// Each one swings on its line with its own momentum and tugs on you a little. When you fire, each one fires
// a Pulse Blaster shot the way you're pointing (your own ship fires the fancy weapons). Each adds to your
// cargo hold. Press C to cut them all loose, and C again near a loose one to hook it back on.
// Traders sometimes sell one, once space has turned strange.
(function (N) {
  const S = () => window.SETTINGS;
  const SYL = ['ko', 'ra', 'vin', 'tel', 'mo', 'sa', 'dri', 'lu', 'ben', 'quo', 'fen', 'ari'];
  const KINDS = ['fuel', 'food', 'water', 'ammo', 'Ce', 'Nd', 'Dy', 'Tb'];

  N.makeTether = function (rng) {
    const T = S().tether, r = 9;
    const hull = N.makeHull(rng, r);
    let w = '';
    for (let i = 0; i < 2; i++) w += SYL[rng.int(0, SYL.length - 1)];
    return {
      name: `${w.charAt(0).toUpperCase() + w.slice(1)} Tender`,
      x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0,
      r, shape: hull.pts, details: hull.details,
      hull: T.hull, maxHull: T.hull,
      cargo: {},   // what it carries while cut loose (when attached, its space is part of your hold)
      cool: 0, flash: 0, invuln: 0,
    };
  };

  const linkLength = (i) => (i === 0 ? S().tether.length : S().tether.linkLength);

  // Line them up behind the ship (after a warp, or when you come back to a saved ship).
  N.lineUpTethers = function (s) {
    let x = s.x, y = s.y;
    const back = s.angle + Math.PI;
    (s.tow || []).forEach((t, i) => {
      x += Math.cos(back) * linkLength(i); y += Math.sin(back) * linkLength(i);
      t.x = x; t.y = y; t.vx = s.vx; t.vy = s.vy; t.angle = s.angle;
    });
  };

  // Move some of the hold into these tether ships, so what's left fits what you still have.
  function shareOutCargo(s, ships) {
    const capAfter = N.holdCapacity(s); // call after they've been taken off s.tow
    const used = N.holdUsed(s), excess = used - capAfter;
    if (excess <= 0 || !ships.length) return;
    const frac = Math.min(1, excess / used);
    for (const k of KINDS) {
      const amt = (s.hold[k] || 0) * frac;
      if (amt <= 0) continue;
      s.hold[k] -= amt;
      for (const t of ships) t.cargo[k] = (t.cargo[k] || 0) + amt / ships.length;
    }
  }

  function cutFrom(g, i) { // everything from index i back comes off the line
    const s = g.ship, off = s.tow.splice(i);
    shareOutCargo(s, off);
    for (const t of off) { t.spin = g.rng.range(-0.6, 0.6); g.loose.push(t); }
    return off;
  }

  function cargoTons(t) { return KINDS.reduce((a, k) => a + (t.cargo[k] || 0) * S().cargo.tons[k], 0); }

  function attach(g, t) {
    const s = g.ship;
    g.loose = g.loose.filter((o) => o !== t);
    s.tow.push(t);
    for (const k of KINDS) { s.hold[k] = (s.hold[k] || 0) + (t.cargo[k] || 0); }
    t.cargo = {};
  }

  // Cargo spills out as canisters when a tether ship is destroyed.
  function spill(g, t) {
    const K = N.combat;
    for (const k of KINDS) {
      const amt = t.cargo[k] || 0;
      if (amt < 1) continue;
      if (N.KIND[k].element) { for (let i = 0; i < Math.min(6, Math.floor(amt)); i++) K.spawnPickup(g, t.x, t.y, t.vx, t.vy, k, 1, true, true); }
      else K.spawnPickup(g, t.x, t.y, t.vx, t.vy, k, Math.round(amt * 0.5), true, true); // about half survives
    }
    t.cargo = {};
  }

  function destroy(g, t) {
    const s = g.ship, i = s.tow.indexOf(t);
    if (i >= 0) {
      cutFrom(g, i);                          // it and everything behind it come off the line...
      g.loose = g.loose.filter((o) => o !== t); // ...and it's gone
    } else g.loose = g.loose.filter((o) => o !== t);
    spill(g, t);
    N.combat.explode(g, t.x, t.y, 22, N.COLORS.white);
    N.audio.boom(1);
    g.say(`TETHER SHIP LOST: THE ${t.name.toUpperCase()}`, N.COLORS.red);
  }

  function hurt(g, t, dmg) {
    if (t.hull <= 0 || t.invuln > 0 || dmg <= 0) return;
    t.hull -= dmg;
    t.flash = 0.15;
    if (t.hull <= 0) destroy(g, t);
  }

  // C: hook on a loose one nearby, or else cut the whole train loose.
  function pressC(g) {
    const s = g.ship, T = S().tether;
    let best = null, bd = T.grabRange;
    const ends = [s, ...s.tow];
    for (const t of g.loose) {
      const d = Math.min(...ends.map((o) => Math.hypot(o.x - t.x, o.y - t.y)));
      if (d < bd) { bd = d; best = t; }
    }
    if (best) {
      if (s.design.capital) { g.say('NO TETHER LINE COULD HOLD A SHIP YOUR SIZE', N.COLORS.amber); return; }
      if (s.tow.length >= T.max) { g.say(`YOU CAN ONLY TOW ${T.max} TETHER SHIPS`, N.COLORS.amber); return; }
      attach(g, best);
      g.say(`TETHER ATTACHED: THE ${best.name.toUpperCase()}`, N.COLORS.green);
      N.audio.pickup();
    } else if (s.tow.length) {
      const off = cutFrom(g, 0);
      const carried = off.reduce((a, t) => a + cargoTons(t), 0);
      g.say(`TETHER RELEASED: ${off.length} SHIP${off.length > 1 ? 'S' : ''} CUT LOOSE` + (carried >= 1 ? ` (CARRYING ${Math.round(carried)} TONS)` : ''), N.COLORS.amber);
      N.audio.shieldToggle(false);
    } else if (g.loose.length) {
      g.say('FLY CLOSER TO HOOK A TETHER SHIP BACK ON', N.COLORS.dim);
    }
  }

  N.updateTethers = function (g, dt) {
    const s = g.ship, T = S().tether, K = N.combat;
    if (!s.tow) s.tow = [];
    if (!g.loose) g.loose = [];
    if (N.input.pressed('KeyC')) pressC(g);

    // Momentum, then the lines: a line only pulls when it's tight (it can go slack).
    for (const t of [...s.tow, ...g.loose]) {
      t.x += t.vx * dt; t.y += t.vy * dt;
      t.flash = Math.max(0, t.flash - dt); t.invuln -= dt;
    }
    for (const t of g.loose) t.angle += t.spin * dt;
    const invShip = 1, invT = 1 / T.mass;
    for (let pass = 0; pass < 3; pass++) {
      s.tow.forEach((b, i) => {
        const a = i === 0 ? s : s.tow[i - 1], L = linkLength(i);
        const ia = i === 0 ? invShip : invT, ib = invT, sum = ia + ib;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d <= L || d === 0) return;
        const nx = dx / d, ny = dy / d, over = d - L;
        a.x += nx * over * (ia / sum); a.y += ny * over * (ia / sum);
        b.x -= nx * over * (ib / sum); b.y -= ny * over * (ib / sum);
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; // moving apart along the line
        if (rel > 0) {
          a.vx += nx * rel * (ia / sum); a.vy += ny * rel * (ia / sum);
          b.vx -= nx * rel * (ib / sum); b.vy -= ny * rel * (ib / sum);
        }
      });
    }
    for (const t of s.tow) {
      t.angle = s.angle; // they point where you point
      const sp = Math.hypot(t.vx, t.vy), cap = S().ship.maxSpeed * 1.5;
      if (sp > cap) { t.vx *= cap / sp; t.vy *= cap / sp; }
    }

    // Fire with you: a Pulse Blaster shot each, drawn from your ship's Pulse cells (so they run down faster).
    const pulse = s.weapons[0], cost = S().pulse.perShot * T.pulsePerShot;
    for (const t of s.tow) {
      t.cool -= dt;
      if (g.alive && N.input.fire() && t.cool <= 0 && pulse && s.pulse >= cost) {
        t.cool = T.cooldown;
        s.pulse -= cost;
        N.fireWeapon(g, { ...pulse, angles: [0] }, t, 'player');
      }
    }

    // Shots aimed at you hit them too. Rocks bump them (fast enough, it hurts and the rock breaks).
    const all = [...s.tow, ...g.loose];
    for (const b of g.bullets) {
      if (b.life <= 0 || !b.hitsPlayer || b.proj === 'mine') continue;
      for (const t of all) {
        if (Math.hypot(b.x - t.x, b.y - t.y) < t.r + b.r) {
          hurt(g, t, b.damage * (b.owner === 'monster' ? S().monsters.damageScale : S().enemies.damageScale));
          b.life = 0;
          break;
        }
      }
    }
    for (const t of [...s.tow, ...g.loose]) {
      if (t.hull <= 0) continue;
      for (const a of g.asteroids) {
        if (a.dead) continue;
        const dx = a.x - t.x, dy = a.y - t.y, d = Math.hypot(dx, dy), rr = a.r * 0.85 + t.r;
        if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d, rvx = t.vx - a.vx, rvy = t.vy - a.vy, rel = Math.hypot(rvx, rvy), vn = rvx * nx + rvy * ny;
        if (vn > 0) { t.vx -= 1.6 * vn * nx; t.vy -= 1.6 * vn * ny; }
        t.x = a.x - nx * rr; t.y = a.y - ny * rr;
        if (rel > S().hull.minCrashSpeed && t.invuln <= 0) {
          const weight = [1.5, 1, 0.6][a.size] || 1;
          K.breakAsteroid(g, a, rvx, rvy);
          hurt(g, t, (rel - S().hull.minCrashSpeed) * S().hull.crashDamagePerSpeed * weight);
          t.invuln = 0.4;
          break;
        }
      }
      for (const st of g.stations) for (const p of N.stationParts(st)) { // stations are solid (every module)
        const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), rr = p.r * 0.95 + t.r;
        if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d, vn = (t.vx - st.vx) * nx + (t.vy - st.vy) * ny;
        if (vn < 0) { t.vx -= 1.6 * vn * nx; t.vy -= 1.6 * vn * ny; }
        t.x = p.x + nx * rr; t.y = p.y + ny * rr;
      }
    }
  };

  // Did the ship or anything it tows touch o (a pod or canister)?
  N.towTouches = (s, o, r) => (s.tow || []).some((t) => Math.hypot(o.x - t.x, o.y - t.y) < r + t.r + 4);

  // Warping: the ones on the line come with you; any you left loose are lost.
  N.warpTethers = function (g) {
    const s = g.ship, n = (g.loose || []).length;
    if (n) g.say(`LEFT BEHIND: ${n} TETHER SHIP${n > 1 ? 'S' : ''} YOU CUT LOOSE`, N.COLORS.amber);
    g.loose = [];
    N.lineUpTethers(s);
  };

  // A trader's offer (hail.js). Only once space has turned strange, and only now and then.
  N.rollTetherOffer = function (g, e) {
    const T = S().tether, lv = N.strangeLevel(g);
    if (e.faction.activity !== 'trade' || lv < T.fromLevel) return null;
    const chance = lv === T.fromLevel ? T.offerChance : T.offerChanceLater; // a little easier one stage on, no more after that
    if (!g.rng.chance(chance)) return null;
    const t = N.makeTether(g.rng);
    t.price = Math.round(g.rng.range(T.price[0], T.price[1]) / 50) * 50;
    return t;
  };

  N.buyTether = function (g) {
    const s = g.ship, shop = g.docked, t = shop.tether, T = S().tether;
    if (!t) { g.tradeMsg = "They don't have a tether ship for sale."; return; }
    if (s.design.capital) { g.tradeMsg = 'No tether line could hold a ship your size.'; return; }
    if (s.tow.length >= T.max) { g.tradeMsg = `You already tow ${T.max} tether ships. That's as many as one line can take.`; return; }
    if (s.credits < t.price) { g.tradeMsg = `The ${t.name} costs ${t.price.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; N.missions.broke(g, t.price); return; }
    s.credits -= t.price;
    shop.tether = null;
    s.tow.push(t);
    N.lineUpTethers(s);
    g.tradeMsg = `The ${t.name} is hooked on behind you. It fires with you, and adds ${T.hold} tons to your hold. C cuts it loose.`;
    g.say(`TETHER SHIP: THE ${t.name.toUpperCase()} IS ON YOUR LINE`, N.COLORS.gold);
    N.audio.upgradeChime();
  };

  // Station repairs: hull points left over after your ship go to the tether ships.
  N.repairTethers = function (s, pts) {
    let used = 0;
    for (const t of s.tow || []) {
      const fix = Math.min(pts - used, Math.floor(t.maxHull - t.hull));
      if (fix > 0) { t.hull += fix; used += fix; }
    }
    return used;
  };
  N.tetherRepairNeed = (s) => (s.tow || []).reduce((a, t) => a + Math.floor(t.maxHull - t.hull), 0);
})(window.NWH);
