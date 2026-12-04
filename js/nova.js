// Nova Field: press V and your ship is wrapped in crackling energy for a few seconds (somewhere between 5 and
// 10, and nothing tells you which). While it's up nothing can hurt you, and whatever you touch is blown apart:
// rocks, shapes, ships, monsters. Huge things (stations, leviathans, capital ships) only take damage from it,
// they're never destroyed by it. Bought from traders, or found in the last pieces of strange shapes.
(function (N) {
  const S = () => window.SETTINGS;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const huge = (o) => o.turret || o.capital || o.type === 'leviathan';

  // V: light one, or switch the lit one off to save what's left of it (and V again relights that one first).
  N.useNova = function (g) {
    const s = g.ship;
    if (s.novaT > 0) { // switch it off: whatever time it had left is kept (but you still don't know how much)
      s.novaLeft = s.novaT; s.novaT = 0;
      g.say('NOVA FIELD OFF. WHAT\'S LEFT OF IT IS SAVED.', '#ffe680');
      N.audio.shieldToggle(false);
      return;
    }
    if (s.novaLeft > 0) { // the part-used one goes back on first
      s.novaT = s.novaLeft; s.novaLeft = 0;
      g.say('NOVA FIELD BACK ON', '#ffe680');
      N.audio.novaOn();
      return;
    }
    if (!(s.novas > 0)) { g.say('NO NOVA FIELDS ON BOARD', N.COLORS.dim); N.audio.empty(); return; }
    s.novas--;
    const V = S().nova;
    s.novaT = g.rng.range(V.seconds[0], V.seconds[1]); // how long: you'll find out
    g.say(`NOVA FIELD!  (${s.novas} LEFT)`, '#ffe680');
    N.audio.novaOn();
  };

  // While it burns: keep the ship untouchable, and blow apart whatever it touches.
  N.updateNova = function (g, dt) {
    const s = g.ship, V = S().nova, K = N.combat;
    if (!(s.novaT > 0)) return;
    s.novaT -= dt;
    if (s.novaT <= 0) { s.novaT = 0; g.say('NOVA FIELD SPENT', N.COLORS.dim); N.audio.shieldToggle(false); return; }
    s.invuln = Math.max(s.invuln, 0.1); // nothing gets through (crashes, rams, shots, bites)
    const R = V.radius;
    const touching = (o, r) => dist(o, s) < R + r;
    const scorch = (o, hit) => { // a huge thing takes damage but is never finished off by the field
      const left = (o.hp || 0) - 1;
      if (left > 0) hit(Math.min(left, V.hugeDamagePerSecond * dt));
    };
    for (const a of g.asteroids) if (!a.dead && touching(a, a.r * 0.85)) K.breakAsteroid(g, a, s.vx - a.vx, s.vy - a.vy);
    for (const e of g.enemies) {
      if (e.dead || e.wingman || !touching(e, e.r * 0.8)) continue;
      if (huge(e)) scorch(e, (d) => K.damageEnemy(g, e, d, 'player'));
      else K.damageEnemy(g, e, e.hp + 1, 'player');
    }
    for (const m of g.monsters) {
      if (m.dead) continue;
      const parts = m.segments ? [m, ...m.segments] : [m];
      if (!parts.some((p) => touching(p, p.r || m.r))) continue;
      if (huge(m)) scorch(m, (d) => N.damageMonster(g, m, d, 'player'));
      else N.damageMonster(g, m, m.hp + 1, 'player');
    }
    for (const st of g.stations) if (!st.gone && N.stationParts(st).some((p) => touching(p, p.r * 0.95))) scorch(st, (d) => N.damageStation(g, st, d, 'player'));
    for (const b of g.bullets) if (b.life > 0 && b.owner !== 'player' && dist(b, s) < R + 6) b.life = 0; // shots fizzle on it
  };

  // ---------------- getting them ----------------
  N.spawnNova = function (g, x, y, vx, vy) {
    const a = g.rng.range(0, Math.PI * 2);
    g.pickups.push({ x, y, vx: vx + Math.cos(a) * 20, vy: vy + Math.sin(a) * 20, kind: 'nova', amount: 1, life: 75, r: 10 });
  };
  N.takeNova = function (g, p) {
    const s = g.ship;
    s.novas = (s.novas || 0) + p.amount;
    g.say(`NOVA FIELD: ${s.novas} ON BOARD (PRESS V)`, '#ffe680');
    g.floaters.push({ x: p.x, y: p.y, text: 'Nova Field', color: '#ffe680', life: 2 });
  };
  // A trader's stock (hail.js): only trade ships carry them, and not all of them.
  N.rollNovaStock = function (g, e) {
    const V = S().nova;
    if (e.faction.activity !== 'trade' || !g.rng.chance(V.traderChance)) return null;
    return { n: g.rng.int(V.traderStock[0], V.traderStock[1]), price: Math.round(g.rng.range(V.price[0], V.price[1]) / 25) * 25 };
  };
  N.buyNova = function (g) {
    const s = g.ship, st = g.docked.novas;
    if (!st || st.n <= 0) { g.tradeMsg = "They don't have any Nova Fields."; return; }
    if (s.credits < st.price) { g.tradeMsg = `A Nova Field costs ${st.price.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; N.missions.broke(g, st.price); return; }
    s.credits -= st.price;
    st.n--;
    s.novas = (s.novas || 0) + 1;
    g.tradeMsg = `Bought a Nova Field for ${st.price.toLocaleString()} credits. You have ${s.novas}. Press V in flight to light it.`;
    N.audio.upgradeChime();
  };
})(window.NWH);
