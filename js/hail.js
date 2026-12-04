// Hailing other ships (H): a word from the captain, a small shop, and once in a blue moon an offer to fly
// with you as a wingman, for a price.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const LINES = {
    mineIce: ["Cold out here. We've got water, if you need it.", "Just cutting ice. Mind the drills.", "Ice is life out here. Ours, anyway."],
    mineRock: ["Rock dust and fuel. That's the life.", "Ore's been thin lately. Buying or selling?", "Careful, we're blasting."],
    trade: ["Everything has a price, friend.", "Small hold, fair prices. Well... fair-ish.", "Looking to deal? Let's deal."],
    patrol: ["Patrol here. Keep your guns cold and we'll get along.", "We keep these lanes safe. Mostly.", "State your business, pilot."],
    scavenge: ["Finders keepers. Want some of what we found?", "Salvage is honest work. Don't ask where it came from.", "One pilot's wreck is another's payday."],
    hunt: ["You've got some nerve, calling us.", "Talk fast."],
  };
  const STOCK = { // what a ship of each kind tends to carry: [min, max] units
    mineIce: { water: [10, 30], fuel: [0, 10], Ce: [0, 3] },
    mineRock: { fuel: [5, 20], ammo: [10, 30], Ce: [0, 4], Nd: [0, 2] },
    trade: { fuel: [5, 20], food: [5, 20], water: [5, 20], ammo: [5, 20], Ce: [0, 3], Nd: [0, 3], Dy: [0, 2], Tb: [0, 1] },
    patrol: { fuel: [5, 15], ammo: [20, 40], food: [5, 10] },
    scavenge: { fuel: [0, 8], food: [0, 8], water: [0, 8], ammo: [0, 15], Ce: [0, 2], Nd: [0, 1] },
    hunt: { ammo: [10, 30], fuel: [0, 10] },
  };

  // The nearest ship you could hail.
  N.hailable = function (g) {
    let best = null, bd = S().hail.range;
    for (const e of g.enemies) {
      if (e.dead || e.parked) continue;
      const d = dist(e, g.ship);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };

  // A ship's little shop, made the first time you hail it (and kept, so it remembers what it sold you).
  function makeShop(g, e) {
    const rng = g.rng, H = S().hail, T = S().trade;
    const goods = {}, prices = {};
    const stock = (e.courier ? STOCK.trade : STOCK[e.faction.activity]) || STOCK.trade; // a freighter carries a bit of everything
    for (const k in T.base) {
      prices[k] = rng.range(T.priceSpread[0], T.priceSpread[1]);
      goods[k] = stock[k] ? rng.int(stock[k][0], stock[k][1]) : 0;
    }
    return {
      isShip: true, ship: e,
      name: e.name, faction: e.faction,
      x: e.x, y: e.y, vx: e.vx, vy: e.vy,
      prices, goods,
      short: g.short,        // what this area is short of
      buyMul: H.shipMarkup,  // they charge more than a station
      sellMul: H.shipPays,   // and pay less
      credits: rng.int(H.shipCredits[0], H.shipCredits[1]),
      stock: {},
    };
  }

  N.openHail = function (g, e) {
    const rng = g.rng, H = S().hail;
    if (N.hostileToPlayer(e)) {
      g.say(`THE ${e.name.toUpperCase()} ANSWERS WITH WEAPONS FIRE`, N.COLORS.red);
      return false;
    }
    if (!e.shop) {
      e.shop = makeShop(g, e);
      e.shop.tether = N.rollTetherOffer(g, e); // now and then a trader has a tether ship (strange space only)
      e.shop.novas = N.rollNovaStock(g, e);    // ...or a Nova Field or two
      e.shop.drones = N.rollDroneStock(g.rng, true); // ...or some drones
      e.shop.modules = N.rollModules(g.rng, true); // ...or nanites, or a refinery
      e.greeting = pick(rng, LINES[e.faction.activity] || LINES.trade);
      e.basePrice = rng.int(H.wingmanPrice[0] / 50, H.wingmanPrice[1] / 50) * 50;
    }
    // Will they fly with you? Rolled once per ship, and again after you've saved them.
    // The better they like you, the likelier, cheaper and longer the deal.
    const good = Math.max(0, e.faction.rep);
    if (!e.wingRolled) {
      e.wingRolled = true;
      const chance = H.wingmanChance + good * H.wingmanChancePerRep + (e.grateful ? H.gratefulBonus : 0);
      e.offerWing = !e.wingman && rng.chance(Math.min(0.9, chance));
    }
    e.wingPrice = Math.max(50, Math.round((e.basePrice * (1 - good / 200)) / 50) * 50);
    e.wingMinutes = Math.round(H.wingmanMinutes + (good / S().factions.repMax) * H.wingmanBonusMinutes);
    let line = e.greeting;
    if (e.faction.temper === 'timid') line = "Please don't shoot! " + line;
    if (e.faction.rep >= 70) line = 'Always a pleasure, friend. ' + line;
    else if (e.faction.rep >= 30) line = 'Good to see you again, friend. ' + line;
    if (e.grateful) line = 'Thanks for the help back there. ' + line;
    if (e.shop.tether) line += ' We have a little tether ship for sale, too.';
    if (e.shop.novas && e.shop.novas.n > 0) line += ' Got a Nova Field, if you can afford it.';
    if (e.wingman) line = `Still with you. ${Math.ceil(e.wingT / 60)} minute${e.wingT > 60 ? 's' : ''} left on our deal.`;
    const delivered = N.missions.onHail(g, e); // a freighter with your prize from a job
    if (delivered) line = delivered;
    g.hail = { ship: e, line, msg: '' };
    return true;
  };

  N.hireWingman = function (g) {
    const e = g.hail.ship, s = g.ship, H = S().hail;
    if (!e.offerWing) return;
    const wings = g.enemies.filter((o) => o.wingman && !o.dead);
    if (wings.length >= H.maxWingmen) { g.hail.msg = `You already have ${H.maxWingmen} wingmen. That's a full formation.`; return; }
    if (s.credits < e.wingPrice) { g.hail.msg = `They want ${e.wingPrice} credits. You have ${Math.floor(s.credits)}.`; return; }
    s.credits -= e.wingPrice;
    e.wingman = true;
    e.wingT = e.wingMinutes * 60;
    // Its place in formation: the first free slot.
    const used = new Set(wings.map((o) => o.wingSlot));
    e.wingSlot = [0, 1, 2].find((k) => !used.has(k));
    // You never know what you're getting: some never touch loot, some grab a bit, some grab everything.
    e.greedLevel = Number(N.weighted(g.rng, { 0: 0.4, 1: 0.35, 2: 0.25 }));
    // ...and its code of conduct, which you only find out about by how you behave.
    e.morals = N.weighted(g.rng, H.morals[e.faction.activity] || H.morals.trade);
    e.judged = new Set();
    e.raidTarget = null;
    e.offerWing = false;
    e.angry = false;
    e.target = null;
    g.hail.msg = `Deal. The ${e.name} will fly with you for ${e.wingMinutes} minutes.`;
    g.say(`THE ${e.name.toUpperCase()} IS FLYING WITH YOU`, N.COLORS.green);
    N.audio.upgradeChime();
  };

  // ---------------- wingman mind ----------------
  // Itself first (anyone who shoots at it), then whatever is coming at you.
  N.wingTarget = function (e, g) {
    const ok = (t) => t && !t.dead && !t.gone;
    if (ok(e.revenge) && e.revenge !== g.ship && dist(e, e.revenge) < 1000) return e.revenge;
    if (ok(e.raidTarget) && dist(e, e.raidTarget) < 1400) return e.raidTarget; // joining your raid
    let best = null, bd = 900;
    for (const o of g.enemies) {
      if (o === e || o.dead || o.parked || o.wingman) continue;
      if (!(o.target === g.ship || N.hostileToPlayer(o))) continue;
      const d = dist(o, g.ship);
      if (d < 700 && dist(o, e) < bd) { bd = dist(o, e); best = o; }
    }
    if (best) return best;
    for (const m of g.monsters) {
      if (m.dead || m.pet) continue; // not the monster that's adopted you
      if ((m.target === g.ship || dist(m, g.ship) < 400) && dist(m, e) < bd) { bd = dist(m, e); best = m; }
    }
    if (best) return best;
    // Nothing to fight. A greedy wingman might go after the loot...
    if (e.greedLevel > 0) {
      const t = e.target;
      if (t && !t.faction && t.kind !== 'monster' && !t.verts && !t.turret && t !== g.ship && ok(t) && (t.life === undefined || t.life > 0)) return t; // keep going for it
      const range = e.greedLevel === 2 ? 600 : 250;
      let loot = null, ld = range;
      for (const p of [...g.pods, ...g.pickups]) {
        if (p.dead || p.noPickup || p.kind === 'missile' || p.kind === 'nova' || (p.life !== undefined && p.life <= 0)) continue;
        const d = dist(p, e);
        if (d < ld) { ld = d; loot = p; }
      }
      if (loot && (e.greedLevel === 2 || Math.random() < 0.35)) return loot;
    }
    return null;
  };

  function quitWing(g, w, line, repDrop) {
    w.wingman = false;
    w.raidTarget = null;
    w.target = null;
    w.faction.rep -= repDrop;
    g.say(`THE ${w.name.toUpperCase()}: "${line}"`, N.COLORS.amber);
  }

  // You just attacked someone who wasn't hostile to you. Each wingman who saw it reacts by its own code.
  // victim: a ship, or a station.
  N.wingmenWitness = function (g, victim) {
    const D = S().hail.disapproval;
    for (const w of g.enemies) {
      if (!w.wingman || w.dead || w === victim) continue;
      w.judged = w.judged || new Set();
      const key = victim.group || victim.name;
      if (w.judged.has(key)) continue; // one reaction per raid, not per shot
      w.judged.add(key);
      if (dist(w, g.ship) > 1500) continue; // it didn't see it
      if (victim.faction === w.faction) { quitWing(g, w, "THOSE ARE OUR PEOPLE! WE'RE DONE.", D.honorable * 2); continue; }
      if (N.atWar(w.faction, victim.faction)) { if (!victim.turret) w.raidTarget = victim; continue; } // their enemies anyway
      if (w.morals === 'pirate') {
        if (!victim.turret) w.raidTarget = victim;
        g.say(`THE ${w.name.toUpperCase()}: "NOW WE'RE TALKING."`, w.color);
      } else if (w.morals === 'honorable') {
        quitWing(g, w, "WE DON'T DO PIRACY. WE'RE DONE HERE.", D.honorable);
      } else {
        w.faction.rep -= D.indifferent;
        g.say(`THE ${w.name.toUpperCase()}: "LEAVE US OUT OF THIS."`, w.color);
      }
    }
  };

  // Where it flies when there's nothing to fight: a little behind you, off to one side.
  N.wingSpot = function (e, g) {
    const s = g.ship, sp = Math.hypot(s.vx, s.vy);
    const back = sp > 30 ? Math.atan2(-s.vy, -s.vx) : s.angle + Math.PI;
    const slot = [[0.7, 130], [-0.7, 130], [0, 190]][e.wingSlot || 0]; // left, right, and one behind
    const a = back + slot[0];
    return { x: s.x + Math.cos(a) * slot[1], y: s.y + Math.sin(a) * slot[1] };
  };
})(window.NWH);
