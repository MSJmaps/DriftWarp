// Missiles: paint a target with the right mouse button, right-click again to fire, and forget about it.
// They lock onto ships, stations and monsters only (never rocks or shapes). Four kinds, from the common Dart
// to the very rare Sunbreaker. The two big ones hit everything near the blast too, and anything they destroy is
// atomized: no wreck, no loot, nothing but a collapsing flash and a drift of glittering particles.
// Nimble targets can dodge (the missile veers off and fizzles); big slow ones almost never do.
(function (N) {
  const S = () => window.SETTINGS;
  const ORDER = ['dart', 'lancer', 'hammer', 'sunbreaker'];
  N.MISSILE_ORDER = ORDER;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const T = (type) => S().missiles.types[type];

  const alive = (o) => !!o && !o.dead && !o.gone;
  const paintable = (o) => alive(o) && (o.faction || o.turret || (o.kind === 'monster' && !o.hidden && !(o.egg > 0)));

  // What's under the mouse pointer: the nearest ship, station or monster to it.
  function thingUnder(g) {
    const s = g.ship, wx = s.x + N.input.mouseX() - N.view.w / 2, wy = s.y + N.input.mouseY() - N.view.h / 2;
    let best = null, bd = Infinity;
    const consider = (o, r) => {
      if (!paintable(o)) return;
      const d = Math.hypot(o.x - wx, o.y - wy);
      if (d < r + 30 && d < bd) { bd = d; best = o; }
    };
    for (const e of g.enemies) consider(e, e.r);
    for (const st of g.stations) consider(st, st.r);
    for (const m of g.monsters) consider(m, m.r);
    return best;
  }

  // Right mouse button: paint what's under the pointer, or fire at what's already painted.
  N.missileClick = function (g) {
    const hit = thingUnder(g);
    if (hit && hit !== g.painted) {
      g.painted = hit;
      g.floaters.push({ x: hit.x, y: hit.y - (hit.r || 10) - 18, text: 'TARGET PAINTED', color: N.COLORS.red, life: 1.2 });
      N.audio.empty();
      return;
    }
    if (paintable(g.painted)) { fire(g); return; }
    g.say('RIGHT-CLICK A SHIP, STATION OR MONSTER TO PAINT IT', N.COLORS.dim);
  };

  const count = (s, type) => (s.missiles && s.missiles[type]) || 0;
  const total = (s) => ORDER.reduce((a, k) => a + count(s, k), 0);

  // X: the next kind of missile you're carrying.
  N.cycleMissile = function (g) {
    const s = g.ship;
    if (!total(s)) { g.say('NO MISSILES ON BOARD', N.COLORS.dim); return; }
    const i = ORDER.indexOf(s.missileSel);
    for (let k = 1; k <= ORDER.length; k++) {
      const t = ORDER[(i + k) % ORDER.length];
      if (count(s, t)) { s.missileSel = t; break; }
    }
    const t = T(s.missileSel);
    g.say(`MISSILES: ${t.name.toUpperCase()} (${t.damage} DAMAGE) x${count(s, s.missileSel)}`, t.color);
  };

  // Will it dodge? Nimble things often do; big slow things almost never.
  function dodges(g, o) {
    const D = S().missiles.dodge;
    const big = o.turret || o.capital || o.type === 'leviathan' || (o.faction && o.size === 2) || (o.kind === 'monster' && o.r > 40);
    return g.rng.chance(big ? D.big : D.nimble);
  }

  function fire(g) {
    const s = g.ship;
    if (!count(s, s.missileSel)) { // nothing of this kind left: take the first kind you do have
      const t = ORDER.find((k) => count(s, k));
      if (!t) { g.say('NO MISSILES ON BOARD', N.COLORS.red); N.audio.empty(); return; }
      s.missileSel = t;
    }
    const type = s.missileSel, t = T(type), target = g.painted;
    s.missiles[type]--;
    const c = Math.cos(s.angle), sn = Math.sin(s.angle);
    g.missileShots = g.missileShots || [];
    g.missileShots.push({
      type, target, x: s.x + c * (s.r + 6), y: s.y + sn * (s.r + 6),
      vx: s.vx + c * 140, vy: s.vy + sn * 140, angle: s.angle,
      life: t.life, miss: dodges(g, target), veer: 0, age: 0,
    });
    g.say(`${t.name.toUpperCase()} AWAY  (${count(s, type)} LEFT)`, t.color);
    N.audio.missileLaunch(type === 'hammer' || type === 'sunbreaker');
  };

  function hurt(g, o, dmg) {
    if (!alive(o) || dmg <= 0) return;
    if (o.turret) N.damageStation(g, o, dmg, 'player');
    else if (o.kind === 'monster') N.damageMonster(g, o, dmg, 'player');
    else if (o.faction) N.combat.damageEnemy(g, o, dmg, 'player');
  }

  function detonate(g, m, target) {
    const t = T(m.type), s = g.ship, K = N.combat;
    N.atomizing = !!t.atomize; // the big ones leave nothing behind (see killEnemy, killMonster, destroyStation)
    const before = new Set([...g.enemies, ...g.monsters, ...g.stations].filter((o) => !o.dead && !o.gone));
    hurt(g, target, t.damage);
    if (t.blast > 0) { // everything near the blast takes some of it, you included
      const near = (o) => o !== target && alive(o) && dist(o, m) < t.blast + (o.r || 0);
      const share = (o) => t.damage * t.blastShare * (1 - dist(o, m) / (t.blast + (o.r || 0)));
      for (const o of [...g.enemies, ...g.monsters, ...g.stations]) if (near(o)) hurt(g, o, share(o));
      if (g.alive && dist(s, m) < t.blast + s.r) K.hurtPlayer(g, t.damage * S().missiles.selfShare * (1 - dist(s, m) / (t.blast + s.r)), 'missile', 'your own missile');
      for (const a of g.asteroids) if (!a.dead && dist(a, m) < t.blast * 0.6 + a.r) {
        if (t.atomize) a.dead = true; else K.breakAsteroid(g, a, 0, 0); // a big one vaporizes the rocks outright
      }
    }
    const gone = [...before].filter((o) => o.dead || o.gone);
    N.atomizing = false;
    // The look: a flash that bursts open, then collapses in on itself to a point.
    const onScreen = Math.abs(m.x - s.x) < N.view.w / 2 + t.flash && Math.abs(m.y - s.y) < N.view.h / 2 + t.flash;
    g.flashes = g.flashes || [];
    g.flashes.push({ x: m.x, y: m.y, R: t.flash, t: 0, dur: t.flashSeconds, big: !!t.atomize });
    if (t.atomize) {
      g.quanta = g.quanta || [];
      const n = m.type === 'sunbreaker' ? 160 : 90;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * t.flash * 0.8, sp = 5 + Math.random() * 25;
        g.quanta.push({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 3 + Math.random() * 3, max: 6, hue: Math.random() < 0.6 ? 190 + Math.random() * 90 : 0, ph: Math.random() * 6 });
      }
      if (onScreen) g.warpFlash = Math.max(g.warpFlash, m.type === 'sunbreaker' ? 0.7 : 0.4); // the whole screen goes white
      N.audio.nuke(m.type === 'sunbreaker');
      for (const o of gone) g.say(`THE ${(o.name || 'TARGET').toUpperCase()} WAS ATOMIZED`, N.COLORS.white);
    } else {
      K.explode(g, m.x, m.y, 20 + t.damage * 0.3, t.color);
      if (onScreen) N.audio.boom(t.damage >= 100 ? 0 : 1);
    }
  }

  N.updateMissiles = function (g, dt) {
    const list = g.missileShots || [];
    if (g.painted && !paintable(g.painted)) g.painted = null;
    for (const m of list) {
      const t = T(m.type);
      m.age += dt; m.life -= dt;
      const tg = paintable(m.target) ? m.target : null;
      if (tg && !m.veer) {
        const d = dist(m, tg), lead = d / Math.max(t.speed, 1);
        const want = Math.atan2(tg.y + (tg.vy || 0) * lead - m.y, tg.x + (tg.vx || 0) * lead - m.x);
        const diff = Math.atan2(Math.sin(want - m.angle), Math.cos(want - m.angle));
        m.angle += Math.max(-t.turn * dt, Math.min(t.turn * dt, diff));
        if (m.miss && d < 150 + (tg.r || 10)) { // it dodges: the missile loses the lock and skews away
          m.veer = 1; m.angle += (Math.random() < 0.5 ? -1 : 1) * 0.9; m.life = Math.min(m.life, 0.8);
          if (Math.abs(tg.x - g.ship.x) < N.view.w / 2 + 100 && Math.abs(tg.y - g.ship.y) < N.view.h / 2 + 100) {
            g.say(`THE ${(tg.name || 'TARGET').toUpperCase()} DODGED YOUR ${t.name.toUpperCase()}`, N.COLORS.amber);
          }
        }
      } else if (!tg && !m.veer) { m.veer = 1; m.life = Math.min(m.life, 1.5); } // its target is gone: it flies on and fizzles
      // Thrust up to speed along its heading.
      const tvx = Math.cos(m.angle) * t.speed, tvy = Math.sin(m.angle) * t.speed, k = Math.min(1, 3 * dt);
      m.vx += (tvx - m.vx) * k; m.vy += (tvy - m.vy) * k;
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (Math.random() < 0.7) g.particles.push({ x: m.x - Math.cos(m.angle) * 6, y: m.y - Math.sin(m.angle) * 6, vx: m.vx * 0.2 + (Math.random() - 0.5) * 30, vy: m.vy * 0.2 + (Math.random() - 0.5) * 30, angle: Math.random() * 6.3, spin: 0, len: 2, life: 0.35, max: 0.35, color: N.COLORS.amber });
      if (tg && !m.veer && dist(m, tg) < (tg.r || 10) * 0.9 + 6) { detonate(g, m, tg); m.life = 0; continue; }
      if (m.life <= 0) N.combat.explode(g, m.x, m.y, 8, t.color); // fizzles out
    }
    g.missileShots = list.filter((m) => m.life > 0);
    for (const f of g.flashes || []) f.t += dt;
    g.flashes = (g.flashes || []).filter((f) => f.t < f.dur);
    for (const q of g.quanta || []) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-0.3 * dt); q.vy *= Math.exp(-0.3 * dt); q.life -= dt; q.ph += dt * 8; }
    g.quanta = (g.quanta || []).filter((q) => q.life > 0);
  };

  // ---------------- finding missiles ----------------
  N.rollMissiles = function (rng) {
    const types = S().missiles.types, w = {};
    for (const k of ORDER) w[k] = types[k].rarity;
    const type = N.weighted(rng, w), pk = types[type].pack;
    return { type, n: rng.int(pk[0], pk[1]) };
  };
  N.spawnMissiles = function (g, x, y, vx, vy, type, n) {
    const a = g.rng.range(0, Math.PI * 2);
    g.pickups.push({ x, y, vx: vx + Math.cos(a) * 25, vy: vy + Math.sin(a) * 25, kind: 'missile', missile: type, amount: n, life: 75, r: 10 });
  };
  N.takeMissiles = function (g, p) {
    const s = g.ship, t = T(p.missile);
    s.missiles = s.missiles || {};
    s.missiles[p.missile] = count(s, p.missile) + p.amount;
    if (!count(s, s.missileSel)) s.missileSel = p.missile;
    g.say(`MISSILES: ${p.amount} ${t.name.toUpperCase()}${p.amount > 1 ? 'S' : ''} (${t.damage} DAMAGE EACH)${t.atomize ? ' !!!' : ''}`, t.color);
    g.floaters.push({ x: p.x, y: p.y, text: `${t.name} x${p.amount}`, color: t.color, life: 2 });
  };
  N.missileTotal = total;
})(window.NWH);
