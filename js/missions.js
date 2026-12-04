// Jobs (the user's design). (Escorts for trade ships are at the bottom of the file's helpers: see makeEscort.) Now and then a station you dock at has work for you: kill so many of one kind of
// monster, one tough one, a leviathan (only out in weird space), or so many ships of a faction it's at war with.
// It names the target and nothing else: finding it is up to you. One job at a time.
//
// The job lasts as long as this stretch of space: warp, or space turning stranger, or leaving the game, and you've
// lost contact with them. Do it and you're paid: credits come through by transmission the moment it's done;
// something from their shop (that you couldn't afford) comes out on one of their freighters, which finds you and
// fits it when you hail it (and trades, like any trader). Shoot them, anger them, or kill one of their ships, and
// the deal's off.
(function (N) {
  const S = () => window.SETTINGS;
  const pick = (rng, a) => a[rng.int(0, a.length - 1)];
  const round50 = (x) => Math.max(50, Math.round(x / 50) * 50);
  const plural = (name) => (/s$/i.test(name) ? name : /[^aeiou]y$/i.test(name) ? name.slice(0, -1) + 'ies' : /(sh|ch|x)$/i.test(name) ? name + 'es' : name + 's');
  const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

  // What the job is about, in a few words.
  N.jobTarget = (job, many) => job.kind === 'leviathan' ? (many ? 'leviathans' : 'leviathan')
    : job.kind === 'ships' ? `${job.faction.short} ship${many ? 's' : ''}`
    : many ? plural(job.sp.name) : job.sp.name;

  // ---------------- what they offer ----------------
  // A faction the station is at war with (raiders first). If there's none, the nearest thing to it.
  function enemyOf(g, st) {
    const live = g.factions.filter((f) => !f.retired && f !== st.faction);
    let f = live.find((o) => N.atWar(st.faction, o) && o.temper === 'hostile') || live.find((o) => N.atWar(st.faction, o));
    if (!f) { f = live.find((o) => o.temper === 'hostile') || N.makeFaction(g, true); N.declareWar(st.faction, f); }
    return f;
  }

  // A monster of the right strangeness: one you've met, or something new (it goes in the bestiary).
  function speciesFor(g) {
    const rng = g.rng, sx = g.strange || 0;
    const known = g.bestiary.filter((sp) => sp.strange <= sx + 0.05);
    if (known.length && rng.chance(0.5)) return pick(rng, known);
    let sp = N.makeSpecies(rng, sx);
    for (let k = 0; k < 6 && g.bestiary.some((o) => o.name === sp.name); k++) sp = N.makeSpecies(rng, sx);
    g.bestiary.push(sp);
    if (g.bestiary.length > S().creatures.maxBestiary) g.bestiary.shift();
    return sp;
  }

  // Things in their shop you can't afford right now: any of them might be the pay instead of credits.
  function prizes(g, st) {
    const s = g.ship, T = N.trade, out = [];
    if (N.upTotal(s) < S().upgrades.max) {
      for (const k of T.UP_ORDER) if (st.stock[k]) out.push({ kind: 'upgrade', type: k, name: `${N.UPGRADES[k].name} module`, value: T.upgradePrice(st, true) });
      for (const k in N.MODULES) {
        if (!N.moduleOffered(st, s, k)) continue;
        const el = k === 'refinery' ? st.modules.refinery : null;
        if (el && s.refinery === el) continue;
        out.push({ kind: 'module', type: k, el, name: el ? `${N.KIND[el].label} Refinery` : 'Nanite Hull Repair', value: N.modulePrice(st, k) });
      }
    }
    if (st.refit && s.refit !== st.refit) out.push({ kind: 'refit', type: st.refit, name: N.REFITS[st.refit].name, value: T.refitPrice(st, st.refit) });
    if (st.twinPulse && !s.twinPulse) out.push({ kind: 'twin', name: 'Twin Pulse', value: T.twinPrice(st) });
    return out.filter((p) => p.value > s.credits);
  }

  function makeOffer(g, st) {
    const M = S().missions, rng = g.rng, lvl = N.strangeLevel(g);
    let job;
    if (lvl >= M.leviathanFrom && rng.chance(M.leviathanChance)) job = { kind: 'leviathan', need: 1 };
    else if (rng.chance(M.shipsChance)) job = { kind: 'ships', faction: enemyOf(g, st), need: rng.int(M.count[0], M.count[1]) };
    else {
      const sp = speciesFor(g), tough = sp.toughness * S().monsters.hpScale >= M.toughHp;
      job = { kind: 'monster', sp, need: tough ? 1 : rng.int(M.count[0], M.count[1]) };
    }
    const P = M.pay, bonus = 1 + lvl * P.levelBonus;
    job.credits = round50(bonus * (job.kind === 'leviathan' ? P.leviathan
      : job.kind === 'ships' ? P.perShip * job.need
      : (P.perKill + job.sp.toughness * S().monsters.hpScale * P.perHp) * job.need));
    const can = prizes(g, st);
    if (can.length && rng.chance(M.itemChance)) job.prize = pick(rng, can);
    job.why = pick(rng, job.kind === 'ships'
      ? ['harassing our traders', 'raiding our convoys', 'shooting up our miners', 'picking off anyone who docks here']
      : ['picking off our haulers', 'eating our miners', 'nesting too close to our docks', 'scaring off the traders', 'hunting our pilots']);
    return job;
  }

  // The station's pitch, as lines for the trade screen.
  N.jobPitch = function (job) {
    if (job.kind === 'escort') {
      const who = job.faction ? `the ${job.faction.name}` : `${NUM[job.count] || job.count} ${plural(job.sp.name)}`;
      return [`"Can't afford it? Then help us out. We've had ${who} on our tail."`,
        `"Keep us in one piece and we'll pay you ${job.credits.toLocaleString()} credits."`,
        ...(job.sp ? [`What we know: ${job.sp.lore}`] : [])];
    }
    const pay = job.prize ? `the ${job.prize.name} is yours` : `we'll pay you ${job.credits.toLocaleString()} credits`;
    const n = NUM[job.need] || job.need;
    if (job.kind === 'leviathan') return [`"A leviathan has been circling out there. Kill one and ${pay}."`];
    if (job.kind === 'ships') return [`"The ${job.faction.name} have been ${job.why}. Take out ${n} of their ships and ${pay}."`];
    const name = job.sp.name;
    return job.need === 1
      ? [`"There's a ${name} out there that's been ${job.why}. Kill it and ${pay}."`, `What we know: ${job.sp.lore}`]
      : [`"${plural(name)} have been ${job.why}. Kill ${n} of them and ${pay}."`, `What we know: ${job.sp.lore}`];
  };

  // ---------------- taking it, and getting paid ----------------
  // Fit the prize to your ship (it comes from the prize itself: the station may be long gone). The name, or null
  // if it can't be fitted (no free slot, or you've got one already).
  function fit(g, job) {
    const s = g.ship, st = job.station, p = job.prize, room = N.upTotal(s) < S().upgrades.max;
    if (p.kind === 'upgrade' && room) { s.up[p.type] = (s.up[p.type] || 0) + 1; if (st.stock[p.type]) st.stock[p.type]--; }
    else if (p.kind === 'module' && p.type === 'nanites' && room && !s.nanites && !s.design.capital) { s.nanites = true; s.naniteHull = s.hull; }
    else if (p.kind === 'module' && p.type === 'refinery' && s.refinery !== p.el && (s.refinery || room)) s.refinery = p.el;
    else if (p.kind === 'refit' && s.refit !== p.type) { s.refit = p.type; s.refitOn = true; if (st.refit === p.type) st.refit = null; }
    else if (p.kind === 'twin' && !s.twinPulse) { s.twinPulse = true; st.twinPulse = false; }
    else return null;
    return p.name;
  }

  // Credits by transmission, the moment the job's done (or an item they couldn't fit after all).
  const THANKS = ['Pleasure doing business with you.', "Good work, pilot. We've credited your account.", 'As promised. Payment sent.',
    "That's one less problem for us. Funds transferred.", 'Nice doing business with you. Come by any time.', 'Good hunting. The money\'s in your account.'];
  function wire(g, job, amount, why, color) {
    const s = g.ship, c = color || N.COLORS.gold;
    s.credits += amount;
    g.say(`THE ${job.station.name.toUpperCase()}: "${(why || pick(g.rng, THANKS)).toUpperCase()}" +${amount.toLocaleString()} CREDITS`, c);
    g.floaters.push({ x: s.x, y: s.y - 30, text: `+${amount.toLocaleString()} CR`, color: c, life: 2.5 });
    N.audio.credits();
    g.stats.jobs = (g.stats.jobs || 0) + 1;
    g.mission = null;
  }

  // The double cross (the user's design). Aliens you don't really understand: now and then, with the job done, they
  // pay only part of what they promised, with an excuse. Friends do it less. Once a faction has crossed you, it'll
  // likely do it again. And now and then, caught out, they take offence: helping them made you their enemy.
  const EXCUSES = ["We've looked at the books. We offered too much. Here's half.", "Sorry, pilot. Funds are tight. This is what we can spare.",
    'Our accountant says half. Take it or leave it. Actually, just take it.', 'Turns out it was a smaller job than we thought. Half seems fair.',
    'Bad month for us. You understand.', "Half now. The other half... we'll see.", 'Prices went up. Your pay went down. Nice doing business with you.',
    "We didn't think you'd survive. Sorry about that. We only have half: {half} instead of {full}.", // (the user's line)
    "Honestly? We bet against you. Here's {half}, not {full}. No hard feelings."];
  const OFFENDED = ["We don't have the funds. And what are you accusing us of?", 'Are you calling us cheats? Get out of our space.',
    "What are you saying about us? We'll remember this, pilot.", 'Half is generous. Ask for more and see what happens.',
    "Don't like it? We don't much like you either."];
  function doubleCross(g, job) {
    const M = S().missions, F = S().factions, f = job.station.faction;
    const friend = Math.max(0, Math.min(1, (f.rep - F.hostileBelow) / (F.repMax - F.hostileBelow)));
    const shifty = M.crossShifty[f.activity] || 1; // raiders and scavengers can't help themselves
    if (!g.rng.chance(f.crossedYou ? M.crossAgain : M.crossChance * (1.6 - 1.2 * friend) * shifty)) return false;
    f.crossedYou = true; // (factions are saved, so they're remembered)
    const half = round50((job.prize ? job.prize.value : job.credits) * M.crossPays);
    const angry = g.rng.chance(M.crossAngry);
    const why = angry ? pick(g.rng, OFFENDED) : job.prize ? `We sold the ${job.prize.name} to someone else. Here's half what it was worth.` : pick(g.rng, EXCUSES);
    wire(g, job, half, why.replace('{half}', half.toLocaleString()).replace('{full}', (job.prize ? job.prize.value : job.credits).toLocaleString()), N.COLORS.amber);
    if (angry) {
      f.rep = Math.min(f.rep, F.hostileBelow - 10);
      g.say(`THE ${f.name.toUpperCase()} ARE NOW HOSTILE TO YOU`, N.COLORS.red);
    }
    return why.replace('{half}', half.toLocaleString()).replace('{full}', (job.prize ? job.prize.value : job.credits).toLocaleString());
  }

  // The prize handed over (by their freighter, or at the station itself).
  function deliver(g, job) {
    const got = fit(g, job);
    if (job.courier) { job.courier.courier = null; job.courier = null; }
    if (!got) { wire(g, job, job.prize.value, `We couldn't fit the ${job.prize.name}, so here's what it's worth.`); return null; }
    g.say(`JOB DONE: THE ${job.station.name.toUpperCase()} FITTED YOUR ${got.toUpperCase()}`, N.COLORS.gold);
    N.audio.upgradeChime();
    g.stats.jobs = (g.stats.jobs || 0) + 1;
    g.mission = null;
    return got;
  }

  // A freighter of theirs, sent out to find you with the prize.
  function sendCourier(g, job) {
    const s = g.ship, a = g.rng.range(0, Math.PI * 2), D = Math.hypot(N.view.w, N.view.h) / 2 + 250;
    const e = N.makeShipOf(g, job.station.faction, s.x + Math.cos(a) * D, s.y + Math.sin(a) * D, 1);
    e.name = `${job.station.faction.short} Freighter`;
    e.courier = job;
    e.vx = s.vx; e.vy = s.vy;
    g.enemies.push(e);
    job.courier = e;
  }

  // ---------------- escorts (the user's design) ----------------
  // A trade ship you couldn't afford something from: "help us out instead". Something's on their tail; it arrives
  // a little after you shake on it and goes for them, not you. Keep them alive, then hail them for your pay.
  function makeEscort(g, e, price) {
    const E = S().escort, rng = g.rng, lvl = N.strangeLevel(g);
    const job = { kind: 'escort', ship: e, need: 0, got: 0 };
    if (rng.chance(E.shipsChance)) {
      const live = g.factions.filter((f) => !f.retired && f !== e.faction);
      job.faction = live.find((f) => f.temper === 'hostile' && N.atWar(e.faction, f)) || live.find((f) => f.temper === 'hostile') || N.makeFaction(g, true);
      N.declareWar(e.faction, job.faction);
      job.count = rng.int(E.ships[0], E.ships[1]) + (lvl >= 3 ? 1 : 0);
    } else {
      job.sp = speciesFor(g);
      job.count = job.sp.toughness * S().monsters.hpScale >= S().missions.toughHp ? E.toughCount : rng.int(E.monsters[0], E.monsters[1]);
    }
    job.credits = round50(Math.max(price || 0, E.pay * (1 + lvl * S().missions.pay.levelBonus)));
    return job;
  }

  // The attack: they turn up a little way off from the ship you're guarding, and go for it.
  function spawnAttack(g, job) {
    const e = job.ship, rng = g.rng, a = rng.range(0, Math.PI * 2), D = Math.hypot(N.view.w, N.view.h) / 2 + 150;
    const x = e.x + Math.cos(a) * D, y = e.y + Math.sin(a) * D, out = [];
    if (job.faction) {
      const group = 'g' + Math.floor(rng() * 1e9);
      for (let i = 0; i < job.count; i++) {
        const o = N.makeShipOf(g, job.faction, x + rng.range(-120, 120), y + rng.range(-120, 120), undefined, group);
        o.escortPrey = e; o.target = e; o.think = 0;
        g.enemies.push(o); out.push(o);
      }
    } else {
      for (const m of N.spawnSpecies(g, job.sp, x, y, 0, 0, { count: job.count, hatchling: true })) { // (hatchling: no hiding as rocks)
        m.escortPrey = e; m.target = e;
        g.monsters.push(m); out.push(m);
      }
    }
    return out;
  }

  function updateEscort(g, job, dt) {
    const e = job.ship;
    if (e.dead) return endJob(g, 'THE {st} WAS DESTROYED. THE DEAL DIED WITH IT.');
    if (!g.enemies.includes(e)) return endJob(g, 'YOU LEFT THE {st} BEHIND. THE DEAL IS OFF.');
    if (N.hostileToPlayer(e)) return endJob(g, 'THE {st} HAS CALLED OFF YOUR DEAL.');
    if (job.done) return;
    if (!job.attackers) {
      if ((job.attackT -= dt) > 0) return;
      job.attackers = spawnAttack(g, job);
      g.say(`THE ${e.name.toUpperCase()}: "HERE THEY COME!"`, N.COLORS.red);
      N.audio.warn();
      return;
    }
    job.left = job.attackers.filter((o) => !o.dead && (g.enemies.includes(o) || g.monsters.includes(o))).length;
    if (!job.left) {
      job.done = true;
      g.say(`THE ${e.name.toUpperCase()}: "THAT'S THE LAST OF THEM. HAIL US, PILOT."`, N.COLORS.gold);
    }
  }

  function endJob(g, text) {
    if (!g.mission) return;
    g.say(text.replace('{st}', g.mission.station.name.toUpperCase()), N.COLORS.amber);
    g.mission = null;
  }

  N.missions = {
    // Docking: pay up, remind you, or (maybe) offer a job. Called after the welcome line is set.
    onDock(g, st) {
      const job = g.mission;
      if (job && job.station === st) {
        if (job.done) { const got = deliver(g, job); g.tradeMsg = got ? `"Saves our freighter the trip. The ${got} is yours: fitted."` : '"Good work."'; return; }
        const left = job.need - job.got;
        g.tradeMsg += job.need === 1 ? ` "That ${N.jobTarget(job, false)}'s still out there."`
          : ` "Still ${NUM[left] || left} more ${N.jobTarget(job, left > 1)} to go."`;
        return;
      }
      if (job || st.isShip || st.offer !== undefined) return;
      st.offer = g.rng.chance(S().missions.offerChance) ? makeOffer(g, st) : null;
      if (st.offer) g.tradeMsg += ' They have a job for you.';
    },

    // At a trade ship, you couldn't afford something (price: what it cost). They may offer a way to earn it.
    broke(g, price) {
      const st = g.docked;
      if (!st || !st.isShip || g.mission || st.offer !== undefined || !st.ship || st.ship.wingman) return;
      st.offer = g.rng.chance(S().escort.offerChance) ? makeEscort(g, st.ship, price) : null;
      if (st.offer) g.tradeMsg += ' "Short of credits? We might have a way you can earn it."';
    },

    // Y takes the job on offer, X turns it down. Returns true if it used the key.
    handleKeys(g, inp) {
      const st = g.docked, job = st && st.offer;
      if (!job || g.mission) return false;
      if (inp.pressed('KeyY')) {
        st.offer = null;
        if (job.kind === 'escort') {
          const e = job.ship, E = S().escort;
          g.mission = Object.assign(job, { station: e, area: g.area, done: false, attackT: g.rng.range(E.attackIn[0], E.attackIn[1]) });
          const k = job.faction ? E.hpBoost.ships : E.hpBoost.monsters; // (it'd never last otherwise)
          e.maxHp *= k; e.hp *= k;
          g.tradeMsg = '"Thank you. Stay close: they won\'t be far behind."';
          g.say(`JOB TAKEN: KEEP THE ${e.name.toUpperCase()} ALIVE`, N.COLORS.gold);
          return true;
        }
        g.mission = Object.assign(job, { station: st, area: g.area, got: 0, done: false, spawnT: g.rng.range(S().missions.spawnFirst[0], S().missions.spawnFirst[1]) });
        g.tradeMsg = '"Good. Come back when it\'s done."';
        g.say(`JOB TAKEN: ${job.need > 1 ? NUM[job.need].toUpperCase() + ' ' : ''}${N.jobTarget(job, job.need > 1).toUpperCase()} FOR THE ${st.name.toUpperCase()}`, N.COLORS.gold);
        return true;
      }
      if (inp.pressed('KeyX')) {
        st.offer = null;
        g.tradeMsg = '"Suit yourself."';
        return true;
      }
      return false;
    },

    // Each frame in flight: the deal still on? Targets turning up out there.
    update(g, dt) {
      const job = g.mission;
      if (!job) return;
      if (job.kind === 'escort') return updateEscort(g, job, dt);
      const st = job.station;
      if (st.destroyed) return endJob(g, 'THE JOB IS OFF: THE {st} IS GONE.');
      if (N.stationAngry(g, st)) return endJob(g, 'THE {st} HAS CALLED OFF YOUR DEAL.');
      if (job.done) { // waiting for their freighter
        const c = job.courier;
        if (c && (c.dead || !g.enemies.includes(c))) { job.courier = null; job.courierT = S().missions.courierResend; } // lost on the way: another
        if (!job.courier && (job.courierT -= dt) <= 0) sendCourier(g, job);
        if (job.courier && !job.courierHello && Math.hypot(job.courier.x - g.ship.x, job.courier.y - g.ship.y) < S().hail.range * 2) {
          job.courierHello = true;
          g.say(`THE ${job.courier.name.toUpperCase()}: "DELIVERY FOR YOU FROM THE ${st.name.toUpperCase()}. HAIL US."`, st.faction.color);
        }
        return;
      }
      job.spawnT -= dt;
      if (job.spawnT > 0) return;
      const M = S().missions;
      job.spawnT = g.rng.range(M.spawnEvery[0], M.spawnEvery[1]);
      // One lot at a time: more turn up once you've dealt with (or lost) the last.
      const around = job.kind === 'ships' ? g.enemies.some((e) => !e.dead && !e.parked && e.faction === job.faction)
        : g.monsters.some((m) => !m.dead && (job.kind === 'leviathan' ? m.type === 'leviathan' : m.sp && m.sp.id === job.sp.id));
      if (around) return;
      if (job.kind === 'ships') { g.forceFaction = job.faction; N.director.spawn(g, 'traffic', false); g.forceFaction = null; }
      else if (g.monsters.length < S().monsters.max) {
        if (job.kind === 'leviathan') N.director.spawn(g, 'leviathan', false);
        else { g.forceSpecies = job.sp; N.director.spawn(g, 'creature', false); g.forceSpecies = null; }
      }
    },

    // Something died at your hands. Does it count? (Or was it one of theirs?)
    onKill(g, o, killer) {
      const job = g.mission;
      if (!job || killer !== 'player') return;
      if (o.faction && o.kind !== 'monster' && o.faction === job.station.faction) { endJob(g, 'YOU KILLED ONE OF THEIR OWN. THE {st} HAS CALLED OFF YOUR DEAL.'); return; }
      if (job.done || job.kind === 'escort') return;
      const counts = job.kind === 'ships' ? o.faction === job.faction && o.kind !== 'monster'
        : job.kind === 'leviathan' ? o.type === 'leviathan'
        : o.kind === 'monster' && o.sp && o.sp.id === job.sp.id && !o.isSplit; // the bits a splitter breaks into don't count
      if (!counts) return;
      job.got++;
      if (job.got >= job.need) {
        job.done = true;
        if (doubleCross(g, job)) return; // half, with an excuse (and now and then, an enemy)
        if (!job.prize) { wire(g, job, job.credits); return; }
        job.courierT = g.rng.range(S().missions.courierDelay[0], S().missions.courierDelay[1]);
        g.say(`THE ${job.station.name.toUpperCase()}: "GOOD WORK. WE'RE SENDING A FREIGHTER WITH YOUR ${job.prize.name.toUpperCase()}."`, N.COLORS.gold);
      } else g.say(`JOB: ${job.got} OF ${job.need} ${N.jobTarget(job, true).toUpperCase()}`, N.COLORS.gold);
    },

    // You hailed one of their freighters: is it the one bringing your prize? A line for the hail, or null.
    onHail(g, e) {
      const job = g.mission;
      if (job && job.kind === 'escort' && job.ship === e) {
        if (!job.done) return job.attackers ? 'Keep them off us!' : "Stay close. They won't be far behind.";
        const crossed = doubleCross(g, job); // traders can be shifty too
        if (crossed) return crossed;
        wire(g, job, job.credits, 'We owe you our lives, pilot. Here\'s your pay.');
        return `We owe you our lives, pilot. ${job.credits.toLocaleString()} credits, as promised.`;
      }
      if (!job || job.courier !== e) return null;
      const got = deliver(g, job);
      return got ? `Nice doing business with you. Here's your ${got}: we've fitted it for you.` : 'Nice doing business with you.';
    },

    // A new stretch of space: you've lost contact with them.
    onNewArea(g) { endJob(g, 'LOST CONTACT WITH THE {st}. THE JOB IS OFF.'); },

    // One short line for the ship panel and the pause screen.
    line(g) {
      const job = g.mission;
      if (!job) return null;
      if (job.kind === 'escort') return job.done ? 'DONE: HAIL THEM' : job.attackers ? `ESCORT: ${job.left ?? job.count} ATTACKING` : 'ESCORT: STAY CLOSE';
      return job.done ? (job.courier ? 'DONE: HAIL THE FREIGHTER' : 'DONE: FREIGHTER COMING')
        : `${N.jobTarget(job, job.need > 1).toUpperCase()} ${job.got}/${job.need}`;
    },

    // For the pause screen: a title and a line.
    detail(g) {
      const job = g.mission;
      if (!job) return null;
      if (job.kind === 'escort') {
        const e = job.ship, who = job.faction ? job.faction.name : plural(job.sp.name);
        return [`YOUR JOB: KEEP THE ${e.name.toUpperCase()} ALIVE`,
          job.done ? `Done. Hail the ${e.name} for your pay.` : job.attackers ? `${job.left ?? job.count} of the ${who} still attacking. Keep them off it.` : `The ${who} are coming for them. Stay close.`];
      }
      return [`YOUR JOB FOR THE ${job.station.name.toUpperCase()}`,
        job.done ? `Done. ${job.courier ? `The ${job.courier.name} is here with your ${job.prize.name}: hail it (H).` : `Their freighter is on its way with your ${job.prize.name}.`}`
          : `${N.jobTarget(job, job.need > 1)}: ${job.got} of ${job.need}`];
    },
  };
})(window.NWH);
