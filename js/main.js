// The game loop: menus, collisions, supplies, warnings, saving and death.
(function (N) {
  const S = window.SETTINGS;
  const C = N.COLORS;
  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  N.view = { w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    N.view.w = window.innerWidth;
    N.view.h = window.innerHeight;
    canvas.width = Math.floor(N.view.w * dpr);
    canvas.height = Math.floor(N.view.h * dpr);
    canvas.style.width = N.view.w + 'px';
    canvas.style.height = N.view.h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();
  N.draw.init(ctx);

  let state = 'title';
  let game = null;
  let hiscore = null;    // the run that just ended: its score, and the name being typed if it made a board
  let scoresView = { board: 0, sel: 0 }; // the high-scores screen (H on the title)
  let clock = 0;
  let abandonArmed = false;
  let deadT = 0;
  let deathCause = '';
  let logReturn = 'paused', logScroll = 0; // the ship's log screen (L)
  let cargoReturn = 'playing';              // the cargo screen (J), where you dump cargo

  // Dump cargo into space: it floats out behind you as canisters (you can scoop them up again after a moment).
  function jettison(g, gd, all) {
    const s = g.ship, have = Math.floor(s.hold[gd.id] || 0);
    const label = gd.label.toLowerCase();
    if (have <= 0) { g.cargoMsg = `There's no ${label} in the hold.`; return; }
    const qty = all ? have : Math.min(S.trade.lotSize, have);
    s.hold[gd.id] -= qty;
    const chunk = N.KIND[gd.id].element ? 5 : 20; // a canister holds up to this much
    const back = s.angle + Math.PI;
    g.dumps = (g.dumps || 0) + 1; // each dump is one temptation: a monster rolls once per dump (see monsters.js)
    for (let left = qty; left > 0; left -= chunk) {
      const n = g.pickups.length;
      spawnPickup(g, s.x + Math.cos(back) * (s.r + 14), s.y + Math.sin(back) * (s.r + 14), s.vx, s.vy, gd.id, Math.min(chunk, left), true, true);
      const p = g.pickups[n];
      if (!p) continue;
      const a = back + g.rng.range(-0.5, 0.5), sp = g.rng.range(50, 90);
      p.vx = s.vx + Math.cos(a) * sp; p.vy = s.vy + Math.sin(a) * sp;
      p.noPickup = S.cargo.jettisonGrabDelay;
      p.life = S.cargo.jettisonFloatSeconds;
      p.dumped = true;                        // hostile ships may take it as tribute (enemies.js)
      p.dumpId = g.dumps;
      if (gd.id === 'food') p.bait = true;    // monsters may go for it instead of you
    }
    g.cargoMsg = `Dumped ${qty} ${label} out the back.`;
    g.say(`JETTISONED ${qty} ${gd.label.toUpperCase()}`, C.amber);
    N.audio.shieldToggle(false);
  }

  // Crack water into fuel (the user's design): from the hold first, then your drinking water. SHIFT: all the
  // water in the hold, but never the drinking water.
  function crack(g, all) {
    const s = g.ship, k = S.cargo.crackFuelPerWater;
    const held = Math.floor(s.hold.water || 0), drink = Math.floor(s.water);
    const room = Math.floor((N.maxOf(s, 'fuel') - s.fuel + Math.max(0, N.holdCapacity(s) - N.holdUsed(s)) / S.cargo.tons.fuel) / k);
    let qty = Math.min(all ? held : S.trade.lotSize, held + (all ? 0 : drink), room);
    if (qty <= 0) { g.cargoMsg = !held && !drink ? 'No water to crack.' : all ? 'No water in the hold (SHIFT leaves your drinking water alone).' : 'No room for more fuel.'; return; }
    const fromHold = Math.min(qty, held);
    s.hold.water -= fromHold;
    s.water -= qty - fromHold;
    give(g, 'fuel', qty * k, s.x, s.y);
    g.cargoMsg = `Cracked ${qty} water into ${+(qty * k).toFixed(1)} fuel.` +
      (qty > fromHold ? (s.water < N.maxOf(s, 'water') * 0.25 ? ' Careful: that was your drinking water, and it\'s running low.' : ' (Some of it was your drinking water.)') : '');
    N.audio.pickup();
  }

  // Weapons on the cargo screen (the user's design): Up/Down picks one (mounted ones first, then the hold),
  // Enter mounts it (a free hard point) or takes it off into the hold, X dumps it into space. The Pulse Blaster
  // stays put.
  N.cargoRows = (s) => [...s.weapons.slice(1).map((w, i) => ({ w, mounted: true, i: i + 1 })), ...(s.stowed || []).map((w, i) => ({ w, mounted: false, i }))];
  function weaponKeys(g, inp) {
    const s = g.ship, rows = N.cargoRows(s);
    if (!rows.length) return false;
    g.cargoSel = Math.max(0, Math.min(rows.length - 1, g.cargoSel || 0));
    if (inp.pressed('ArrowUp')) { g.cargoSel = Math.max(0, g.cargoSel - 1); return true; }
    if (inp.pressed('ArrowDown')) { g.cargoSel = Math.min(rows.length - 1, g.cargoSel + 1); return true; }
    const r = rows[g.cargoSel];
    if (inp.pressed('Enter') || inp.pressed('NumpadEnter')) {
      if (r.mounted) { // off the hard point, into the hold
        s.weapons.splice(r.i, 1);
        s.stowed = s.stowed || [];
        s.stowed.unshift(r.w);
        if (s.slot >= s.weapons.length || s.slot === r.i) s.slot = 0;
        g.cargoMsg = `Took the ${r.w.name} off its hard point. It's in the hold.` + (N.holdUsed(s) > N.holdCapacity(s) + 0.5 ? ' (Your hold is over-full.)' : '');
      } else if (s.weapons.length < 1 + N.hardpoints(s)) { // onto a free hard point
        s.stowed.splice(r.i, 1);
        s.weapons.push(r.w);
        g.cargoMsg = `Mounted the ${r.w.name} (key ${s.weapons.length}).`;
      } else g.cargoMsg = `No free hard point. Take one weapon off first (select it, Enter), then mount this one.`;
      N.audio.pickup();
      g.cargoSel = Math.min(g.cargoSel, N.cargoRows(s).length - 1);
      return true;
    }
    if (inp.pressed('KeyL')) { // load it from the AMMO in the hold
      const w = r.w;
      if (w.energy) g.cargoMsg = `The ${w.name} runs on Pulse. It doesn't take ammo.`;
      else if (w.rounds >= S.ammo.maxPerWeapon) g.cargoMsg = `The ${w.name} is full (${w.rounds} rounds).`;
      else {
        const n = N.reloadFromHold(s, w), per = N.ammoPerRound(w);
        g.cargoMsg = n ? `Loaded ${n} round${n > 1 ? 's' : ''} into the ${w.name} (${+per.toFixed(1)} ammo a round). It has ${w.rounds} now.`
          : `Not enough ammo in the hold. The ${w.name} takes ${+per.toFixed(1)} ammo a round.`;
        if (n) N.audio.pickup(); else N.audio.empty();
      }
      return true;
    }
    if (inp.pressed('KeyX')) { // out the back
      if (r.mounted) { s.weapons.splice(r.i, 1); if (s.slot >= s.weapons.length || s.slot === r.i) s.slot = 0; } else s.stowed.splice(r.i, 1);
      const back = s.angle + Math.PI;
      spawnWeaponPickup(g, s.x + Math.cos(back) * (s.r + 16), s.y + Math.sin(back) * (s.r + 16), s.vx + Math.cos(back) * 60, s.vy + Math.sin(back) * 60, r.w, S.cargo.jettisonGrabDelay);
      g.cargoMsg = `Dumped the ${r.w.name} out the back.`;
      N.audio.shieldToggle(false);
      g.cargoSel = Math.max(0, Math.min(g.cargoSel, N.cargoRows(s).length - 1));
      return true;
    }
    return false;
  }

  // Moving supplies from the hold into the ship (the user's design): fills a gauge as far as it goes, or for ammo,
  // loads the round-firing guns, emptiest first, at each gun's price. (The hold still tops up a low gauge on its own.)
  function moveToShip(g, gd) {
    const s = g.ship, k = gd.id, label = gd.label.toLowerCase();
    if (N.KIND[k].element) { g.cargoMsg = `Rare earths don't go into the ship's systems. Sell them, or fit a refinery to burn one for fuel.`; return; }
    if ((s.hold[k] || 0) < 1) { g.cargoMsg = `There's no ${label} in the hold.`; return; }
    if (k === 'ammo') {
      const guns = s.weapons.filter((w) => !w.energy && !w.starter).sort((a, b) => a.rounds - b.rounds);
      if (!guns.length) { g.cargoMsg = 'None of your mounted guns take ammo (the Pulse Blaster and energy guns run on Pulse).'; return; }
      let n = 0;
      for (const w of guns) n += N.reloadFromHold(s, w);
      g.cargoMsg = n ? `Loaded ${n} round${n > 1 ? 's' : ''} into your guns. ` + guns.map((w) => `${w.name} x${w.rounds}`).join(', ') + '.'
        : guns.every((w) => w.rounds >= S.ammo.maxPerWeapon) ? 'Your guns are full.' : 'Not enough ammo in the hold for even one round.';
      if (n) N.audio.pickup();
      return;
    }
    const room = N.maxOf(s, k) - s[k];
    if (room < 1) { g.cargoMsg = `Your ${label} gauge is already full.`; return; }
    const move = Math.min(Math.floor(s.hold[k]), Math.floor(room));
    s.hold[k] -= move;
    s[k] += move;
    g.cargoMsg = `Moved ${move} ${label} from the hold into the ship's ${label} tank.`;
    N.audio.pickup();
  }

  function cargoKeys(g, inp) {
    if (weaponKeys(g, inp)) return false;
    if (inp.pressed('KeyC')) { crack(g, inp.shift()); return false; }
    if (inp.pressed('KeyT')) { // what the item keys do: dump it, or move it into the ship
      g.cargoMode = g.cargoMode === 'ship' ? 'dump' : 'ship';
      g.cargoMsg = g.cargoMode === 'ship' ? 'Item keys now MOVE supplies into the ship.' : 'Item keys now DUMP cargo out the back.';
      return false;
    }
    for (const gd of N.trade.GOODS) if (inp.pressed(gd.key)) (g.cargoMode === 'ship' ? moveToShip(g, gd) : jettison(g, gd, inp.shift()));
    return inp.pressed('KeyJ') || inp.pressed('Escape');
  }

  function newGame(saved) {
    const seed = ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const rng = N.makeRng(seed);
    game = {
      seed,
      rng,
      ship: N.newShip(saved, rng),
      asteroids: [], bullets: [], pickups: [], pods: [], enemies: [], particles: [], floaters: [], messages: [],
      alive: true,
      factions: saved && saved.factions ? saved.factions : [],
      stations: [],
      monsters: [],
      bestiary: saved && saved.bestiary ? saved.bestiary : [], // creature species met this run
      debris: [],
      vortices: [],
      strange: 0, strangeMax: 0, campT: 0, // strangeness is never saved: a fresh sitting starts in ordinary space
      area: saved && saved.area ? saved.area : 0, short: null, // areas are counted (see areas.js); coming back counts as a new one
      pocket: null, // somewhere wrong that a warp dropped you (never saved: coming back gets you out)
      loose: [],    // tether ships you've cut loose (see tether.js)
      hulks: [],    // dead capital ships drifting (see flagship.js)
      dockOffer: null, dockDeclined: null, docked: null, tradeMode: 'sell', tradeMsg: '',
      announced: new Set(),
      time: saved ? saved.time : 0,
      stats: saved ? { warps: 0, kills: 0, stations: 0, monsters: 0, lives: S.lives.start, ...saved.stats }
        : { rocks: 0, pods: 0, distance: 0, warps: 0, kills: 0, stations: 0, monsters: 0,
          hardcore: N.hardcore.on, lives: N.hardcore.on ? 1 : S.lives.start }, // (HARDCORE: one ship, locked in for the run)
      saveTimer: 0,
      warpCooldown: 0,
      warpSpool: -1,
      warpFlash: 0,
      flags: {},
    };
    // Big moments also get a banner, so you can catch them while flying.
    const BIG = /SIGHTED|LAUNCHING FIGHTERS|SENSORS:|HOSTILE TO YOU|LEVIATHAN|LAUNCHING|HAS BEEN DESTROYED|GRATEFUL|UPGRADE DESTROYED|KNOCKED OUT|FLYING WITH YOU|DRAWN ATTENTION|WE'RE DONE|NOW WE'RE TALKING|BREAKS OFF/;
    game.log = saved && saved.log ? saved.log : [];
    // High scores: which board this run goes on (the starting difficulty; continuing in easier space moves it
    // down, never up), and the credits it started with (only money earned from here on counts).
    // The space is locked in for the run: a new game takes the title screen's choice, a saved one keeps its own.
    game.stats.space = saved ? N.stability.of(saved) : N.stability.pref;
    N.stability.locked = game.stats.space;
    game.stats.board = Math.min(game.stats.board ?? game.stats.space, game.stats.space);
    if (!game.stats.startHold) game.stats.startHold = S.cargo.capacity * game.ship.design.cargoMul; // the hold you started with (scores)
    game.lastCredits = game.ship.credits;
    game.say = (text, color) => {
      const c = color || C.green;
      game.messages.push({ text, color: c, age: 0 });
      if (game.messages.length > 6) game.messages.shift();
      game.log.push({ t: game.time, text, color: c }); // the ship's log keeps everything (press L)
      if (game.log.length > S.messages.logLength) game.log.shift();
      if (S.messages.banners && BIG.test(text)) game.banner = { text, color: c, age: 0 };
    };
    if (!saved) N.maybeStartCapital(game); // you've earned one before, and chose to start in it
    if (!saved) N.maybeTailGun(game);      // two players: a tail gunner on the controller
    const d = game.ship.design;
    if (saved) game.say('SYSTEMS RESTORED. STILL ADRIFT. NOTHING HERE LOOKS FAMILIAR.');
    else {
      game.say(`YOUR SHIP: THE ${d.name.toUpperCase()} (${d.traits.toUpperCase()})`);
      game.say('SHIP ONLINE. NO HOME SIGNAL FOUND.');
    }
    N.hated = false;
    N.lineUpTethers(game.ship); // a saved ship's tether ships, back on the line behind it
    N.newArea(game); // before the first things are placed, so they're short too
    N.director.start(game);
  }

  // ---------- helpers ----------
  function explode(g, x, y, r, color) {
    const n = 6 + Math.floor(r / 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 120;
      const max = 0.5 + Math.random() * 0.8;
      g.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        angle: Math.random() * 6.3, spin: (Math.random() - 0.5) * 8,
        len: 3 + Math.random() * r * 0.25, life: max, max, color,
      });
    }
  }

  // noRoll: don't roll for an upgrade (used when a destroyed ship spills what it had grabbed).
  // keep: never skip it for a shortage (it was already found once).
  function spawnPickup(g, x, y, vx, vy, kind, amount, noRoll, keep) {
    if (!N.KIND[kind]) { console.warn('DriftWarp: ignored a canister of unknown kind', kind); return; } // safety net
    if (!keep && N.scarce(g, kind)) return; // this area is short of it
    const a = Math.random() * Math.PI * 2;
    g.pickups.push({ x, y, vx: vx + Math.cos(a) * 25, vy: vy + Math.sin(a) * 25, kind, amount, life: 45, r: 9 });
    if (!noRoll) rollUpgrade(g, x, y, vx, vy);
  }

  // About 1 drop in 100 comes with an upgrade module.
  function rollUpgrade(g, x, y, vx, vy) {
    if (!g.rng.chance(S.upgrades.dropChance)) return;
    spawnUpgrade(g, x, y, vx, vy, N.weighted(g.rng, S.upgrades.weights));
    if (onScreen(g, { x, y }, 400)) {
      g.say('SENSORS: UPGRADE MODULE DETECTED!', C.gold);
      N.audio.upgradeChime();
    }
  }

  function spawnUpgrade(g, x, y, vx, vy, type) {
    const a = Math.random() * Math.PI * 2;
    g.pickups.push({ x, y, vx: vx + Math.cos(a) * 15, vy: vy + Math.sin(a) * 15, kind: 'upgrade', upgrade: type, life: 90, r: 11 });
  }

  function takeUpgrade(g, p) {
    const s = g.ship, U = N.UPGRADES[p.upgrade];
    const full = N.upTotal(s) >= S.upgrades.max, holdMax = p.upgrade === 'cargo' && (s.up.cargo || 0) >= S.cargo.maxExpansions;
    if (full || holdMax) {
      g.say(holdMax ? 'YOUR HOLD CAN\'T BE EXPANDED ANY FURTHER' : 'UPGRADES MAXED OUT: NO ROOM FOR ANOTHER MODULE', C.amber);
      p.life = 30; p.noPickup = 3; // leave it floating
      return false;
    }
    s.up[p.upgrade] = (s.up[p.upgrade] || 0) + 1;
    g.say(`UPGRADE: ${U.name.toUpperCase()} (${U.effect.toUpperCase()} NOW ${N.upPercent(s, p.upgrade)})`, C.gold);
    g.floaters.push({ x: p.x, y: p.y, text: U.name, color: C.gold, life: 2.5 });
    N.audio.upgradeChime();
    return true;
  }

  function breakAsteroid(g, a, ivx, ivy) {
    a.dead = true;
    if (a.cocoon) N.releaseCocoon(g, a); // something was inside
    const shape = a.kind === 'shape';
    explode(g, a.x, a.y, a.r, shape ? a.color : a.kind === 'ice' ? C.ice : C.white);
    N.audio.boom(a.size);
    if (a.size < S.asteroids.sizes.length - 1) {
      for (let i = 0; i < 2; i++) {
        const ang = g.rng.range(0, Math.PI * 2), sp = g.rng.range(30, 90) * (1 + a.size * 0.3);
        const piece = N.makeAsteroid(g.rng,
          a.x + Math.cos(ang) * a.r * 0.3, a.y + Math.sin(ang) * a.r * 0.3, a.size + 1, a.kind,
          a.vx + Math.cos(ang) * sp + ivx * 0.03, a.vy + Math.sin(ang) * sp + ivy * 0.03);
        g.asteroids.push(shape ? N.shapePiece(a, piece) : piece); // a shape breaks into smaller ones of itself
      }
    } else if (shape) { // no supplies in a shape, but rare earths (more often from a charged one)
      g.stats.rocks++;
      dropRareEarth(g, a.x, a.y, a.vx, a.vy, N.shapeRareChance(a), S.rareEarths.crystalWeights);
      if (g.rng.chance(a.power ? S.nova.chargedShapeChance : S.nova.shapeChance)) N.spawnNova(g, a.x, a.y, a.vx, a.vy); // now and then, a Nova Field
    } else {
      g.stats.rocks++;
      const D = S.drops, ch = D.chance[a.kind] || 0; // only ice holds supplies (water); plain rock, rare earths
      if (ch && D.weights[a.kind] && g.rng.chance(ch)) {
        const kind = N.weighted(g.rng, D.weights[a.kind]);
        const bars = g.rng.int(D.barsMin, D.barsMax);
        spawnPickup(g, a.x, a.y, a.vx, a.vy, kind, barsOf(kind, bars));
      }
      if (a.kind === 'crystal') dropRareEarth(g, a.x, a.y, a.vx, a.vy, S.rareEarths.crystalChance, S.rareEarths.crystalWeights);
      else dropRareEarth(g, a.x, a.y, a.vx, a.vy, S.rareEarths.rockChance * (1 + S.strangeness.rareEarthBoost * g.strange));
    }
  }

  function dropRareEarth(g, x, y, vx, vy, chance, weights) {
    if (!g.rng.chance(chance)) return;
    const R = S.rareEarths;
    spawnPickup(g, x, y, vx, vy, N.weighted(g.rng, weights || R.weights), g.rng.int(R.amount[0], R.amount[1]));
  }

  // Each hit has a small chance to wreck one of your upgrades.
  // Every hit you take: a small chance to wreck an upgrade, and a smaller one to knock out a thruster.
  function hullHit(g) {
    maybeLoseUpgrade(g);
    N.wearAutocannon(g);
    const s = g.ship;
    if (!g.rng.chance(S.thrusters.breakChance)) return;
    const ok = Object.keys(s.broken).filter((k) => !s.broken[k]);
    if (!ok.length) return;
    const k = ok[g.rng.int(0, ok.length - 1)];
    s.broken[k] = true;
    const name = { main: 'MAIN ENGINE', reverse: 'NOSE THRUSTERS', left: 'LEFT THRUSTER', right: 'RIGHT THRUSTER' }[k];
    g.say(`${name} KNOCKED OUT! A STATION CAN REPAIR IT.`, C.red);
  }

  function maybeLoseUpgrade(g) {
    const s = g.ship;
    if (N.upTotal(s) <= 0 || !g.rng.chance(S.upgrades.loseChance)) return;
    const owned = [];
    for (const k in s.up) for (let i = 0; i < s.up[k]; i++) owned.push(k);
    for (const k of N.modulesFitted(s)) owned.push('module:' + k); // nanites and refineries can go too
    const k = owned[g.rng.int(0, owned.length - 1)];
    if (k.startsWith('module:')) { N.loseModule(g, k.slice(7)); return; }
    s.up[k]--;
    const U = N.UPGRADES[k];
    g.say(`UPGRADE DESTROYED: ${U.name.toUpperCase()}` + (s.up[k] ? ` (${s.up[k]} LEFT)` : ' (NONE LEFT)'), C.red);
    g.floaters.push({ x: s.x, y: s.y - 30, text: `-${U.name.toUpperCase()}`, color: C.red, life: 2.5 });
    N.audio.warn();
  }

  // How much a canister of so many bars holds. Ammo comes in rounds; the rest in gauge units (16 bars = full).
  function barsOf(kind, bars) {
    return kind === 'ammo' ? bars * S.ammo.roundsPerBar : (bars * S[kind].max) / 16;
  }

  // Ammo loads the selected found weapon (or the emptiest one); extra rounds go to the hold.
  function giveRounds(g, amount, x, y, offset) {
    const s = g.ship, found = s.weapons.filter((w) => !w.energy);
    let w = s.weapons[s.slot];
    if (!w || w.energy) w = found.sort((a, b) => a.rounds - b.rounds)[0];
    let loaded = 0, used = 0; // rounds into the gun, and the ammo that took (a heavy gun takes more a round)
    if (w) { const r = N.loadRounds(s, w, amount); loaded = r.rounds; used = r.used; }
    const free = Math.max(0, N.holdCapacity(s) - N.holdUsed(s));
    const toHold = Math.min(amount - used, free / S.cargo.tons.ammo);
    s.hold.ammo += toHold;
    const a = Math.round(loaded), b = Math.round(toHold);
    let text;
    if (a > 0 && b > 0) text = `+${a} ROUNDS, +${b} TO HOLD`;
    else if (a > 0) text = `+${a} ROUNDS: ${w.name.toUpperCase()}`;
    else if (b > 0) text = `+${b} AMMO TO HOLD`;
    else text = 'HOLD FULL';
    g.floaters.push({ x, y: y - offset, text, color: N.KIND.ammo.color, life: 1.8 });
    return used + toHold;
  }

  // How much of a supply there's room for: the gauge (or, for ammo, the weapons' magazines) plus the hold.
  function roomFor(s, kind) {
    const free = Math.max(0, N.holdCapacity(s) - N.holdUsed(s)) / S.cargo.tons[kind];
    if (kind === 'ammo') return free + s.weapons.filter((w) => !w.energy).reduce((t, w) => t + Math.max(0, S.ammo.maxPerWeapon - w.rounds), 0);
    return free + (N.KIND[kind].element ? 0 : Math.max(0, N.maxOf(s, kind) - s[kind]));
  }
  const supply = (kind) => !!(S.cargo.tons[kind] && N.KIND[kind]); // fuel, rations, water, ammo, rare earths
  // Touching something with no room for it: it stays floating, and says so (now and then, not every frame).
  function holdFull(g, p, x, y) {
    if ((p.fullT || 0) > g.time) return;
    p.fullT = g.time + 1.5;
    g.floaters.push({ x, y, text: 'HOLD FULL', color: C.amber, life: 1.4 });
  }

  // Supplies fill the gauge first; whatever doesn't fit goes into the cargo hold. Returns what it took (exactly).
  function give(g, kind, amount, x, y, offset = 0) {
    if (kind === 'ammo') return giveRounds(g, amount, x, y, offset);
    const s = g.ship, max = N.KIND[kind].element ? 0 : N.maxOf(s, kind);
    if (amount - Math.max(0, (max || 0) - (s[kind] || 0)) > 0) amount = Math.min(amount, roomFor(s, kind)); // (what can't fit stays out)
    const toGauge = max ? Math.min(amount, Math.max(0, max - s[kind])) : 0;
    s[kind] += toGauge;
    const free = Math.max(0, N.holdCapacity(s) - N.holdUsed(s));
    const toHold = Math.min(amount - toGauge, free / S.cargo.tons[kind]);
    s.hold[kind] += toHold;
    const a = Math.round(toGauge), b = Math.round(toHold);
    const k = N.KIND[kind];
    let text;
    if (a > 0 && b > 0) text = `+${a} ${k.label}, +${b} TO HOLD`;
    else if (a > 0) text = `+${a} ${k.label}`;
    else if (b > 0) text = `+${b} ${k.label} TO HOLD`;
    else text = 'HOLD FULL';
    g.floaters.push({ x, y: y - offset, text, color: k.color, life: 1.8 });
    return toGauge + toHold;
  }

  function spawnWeaponPickup(g, x, y, vx, vy, weapon, noPickup = 0) {
    const a = Math.random() * Math.PI * 2;
    g.pickups.push({ x, y, vx: vx + Math.cos(a) * 20, vy: vy + Math.sin(a) * 20, kind: 'weapon', weapon, life: 60, r: 10, noPickup });
  }

  // A free hard point: it's mounted straight away. Otherwise it goes in the hold (J to choose what's mounted), and
  // if the hold's full it's left floating. Returns false to leave it.
  function takeWeapon(g, p) {
    const s = g.ship, w = p.weapon, stats = `${Math.round(w.damage)} DAMAGE, ${w.energy ? w.pulseCost + ' PULSE A SHOT' : w.rounds + ' ROUNDS'}`;
    if (s.weapons.length < 1 + N.hardpoints(s)) {
      s.weapons.push(w);
      g.say(`NEW WEAPON IN SLOT ${s.weapons.length}: ${w.name.toUpperCase()} (${stats})`, w.look ? w.look.color : '#c8a2ff');
    } else if (N.holdCapacity(s) - N.holdUsed(s) >= S.weapons.tonsInHold) {
      s.stowed = s.stowed || [];
      s.stowed.push(w);
      g.say(`STOWED IN THE HOLD: ${w.name.toUpperCase()} (${stats}). NO FREE HARD POINT.`, '#c8a2ff');
    } else {
      g.say(`NO HARD POINT AND NO ROOM IN THE HOLD FOR THE ${w.name.toUpperCase()}`, C.amber);
      p.noPickup = 3; // leave it floating
      return false;
    }
    g.floaters.push({ x: p.x, y: p.y, text: w.name, color: '#c8a2ff', life: 2.2 });
    return true;
  }

  const onScreen = (g, o, pad = 0) => Math.abs(o.x - g.ship.x) < N.view.w / 2 + pad && Math.abs(o.y - g.ship.y) < N.view.h / 2 + pad;

  // attacker is 'player' or the ship that fired.
  function damageEnemy(g, e, dmg, attacker) {
    if (e.dead) return;
    e.hp -= dmg;
    e.flash = 0.08;
    N.onShipAttacked(g, e, attacker);
    if (e.hp <= 0) killEnemy(g, e, attacker);
  }

  function killEnemy(g, e, killer) {
    const E = S.enemies;
    e.dead = true;
    N.onShipKilled(g, e, killer);
    N.missions.onKill(g, e, killer); // one for a job (or one of the people who gave you it)
    if (N.atomizing) { // a big missile: nothing left at all, not even wreckage (missiles.js says so)
      if (killer === 'player') { g.stats.kills++; N.scoreShipKill(g, e); N.addStrange(g, S.strangeness.perKill); }
      return;
    }
    explode(g, e.x, e.y, e.r * 2, e.color);
    N.makeWreck(g, e.x, e.y, e.vx * 0.5, e.vy * 0.5, e.shape, e.color); // it leaves its broken hull behind
    explode(g, e.x, e.y, e.r, C.white);
    if (onScreen(g, e, 200)) N.audio.boom(0);
    if (killer === 'player') {
      g.stats.kills++;
      N.scoreShipKill(g, e);
      N.addStrange(g, S.strangeness.perKill);
      g.say(`DESTROYED THE ${e.name.toUpperCase()}`, C.green);
    } else if (killer === 'rock' && onScreen(g, e, 300)) {
      g.say(`THE ${e.name.toUpperCase()} SMASHED INTO AN ASTEROID`, C.dim);
    } else if (killer && killer.name && onScreen(g, e, 300)) {
      g.say(`THE ${killer.name.toUpperCase()} DESTROYED THE ${e.name.toUpperCase()}`, C.dim);
    }
    // Everything it grabbed comes back out...
    for (const item of e.loot || []) {
      const a = g.rng.range(0, Math.PI * 2), sp = g.rng.range(20, 60);
      if (item.pod) g.pods.push({ x: e.x, y: e.y, vx: e.vx + Math.cos(a) * sp, vy: e.vy + Math.sin(a) * sp, r: 12, angle: a, spin: 1, contents: item.pod });
      else if (item.weapon) spawnWeaponPickup(g, e.x, e.y, e.vx, e.vy, item.weapon);
      else if (item.upgrade) spawnUpgrade(g, e.x, e.y, e.vx, e.vy, item.upgrade);
      else spawnPickup(g, e.x, e.y, e.vx, e.vy, item.kind, item.amount, true, true);
    }
    // ...plus whatever the ship itself was carrying.
    if (e.faction.activity === 'trade') for (let i = 0; i < g.rng.int(1, 3); i++) dropRareEarth(g, e.x, e.y, e.vx, e.vy, 1);
    if (e.capital) { // a giant goes down: a fortune in the wreckage
      g.say(`THE ${e.name.toUpperCase()} HAS BEEN DESTROYED!`, C.gold);
      for (let i = 0; i < 4; i++) explode(g, e.x + g.rng.range(-e.r, e.r), e.y + g.rng.range(-e.r, e.r), 60, i % 2 ? e.color : C.white);
      N.audio.death();
      for (let i = 0; i < g.rng.int(6, 10); i++) dropRareEarth(g, e.x + g.rng.range(-e.r, e.r), e.y + g.rng.range(-e.r, e.r), e.vx, e.vy, 1);
      for (let i = 0; i < g.rng.int(4, 7); i++) { const k = N.weighted(g.rng, { fuel: 1, food: 1, water: 1, ammo: 1 }); spawnPickup(g, e.x + g.rng.range(-e.r, e.r), e.y + g.rng.range(-e.r, e.r), e.vx, e.vy, k, barsOf(k, g.rng.int(3, 6)), true); }
    }
    const MD = S.missiles.shipDrop; // missiles, now and then (raiders and patrols carry them most)
    if (g.rng.chance(e.capital ? MD.capital : MD[e.faction.activity] !== undefined ? MD[e.faction.activity] : MD.other)) {
      const r = N.rollMissiles(g.rng); N.spawnMissiles(g, e.x, e.y, e.vx, e.vy, r.type, r.n);
    }
    const drops = e.faction.activity === 'trade' ? g.rng.int(2, 4) : (g.rng.chance(E.supplyDropChance) ? 1 : 0);
    for (let i = 0; i < drops; i++) {
      const kind = N.weighted(g.rng, { fuel: 1, food: 1, water: 1, ammo: 1 });
      const bars = g.rng.int(E.supplyBarsMin, E.supplyBarsMax);
      spawnPickup(g, e.x, e.y, e.vx, e.vy, kind, barsOf(kind, bars));
    }
    if (g.rng.chance(e.faction.activity === 'trade' ? 0.6 : E.weaponDropChance)) {
      // A copy of its gun, with a partly used magazine.
      const w = { ...e.weapon, mods: [...e.weapon.mods], rounds: Math.max(4, Math.round((e.weapon.rounds || 20) * g.rng.range(0.4, 0.9))) };
      spawnWeaponPickup(g, e.x, e.y, e.vx, e.vy, w);
    }
  }

  // A heavy hit from a station gun. The force field can soak it, but it burns a lot of fuel doing so.
  function stationHitPlayer(g, dmg, st) {
    const s = g.ship;
    if (s.novaT > 0 || s.respawnT > 0) return; // a lit Nova Field (or the moments after a continue) stops even station guns
    if (s.shield) {
      s.fuel = Math.max(0, s.fuel - S.stations.shieldDrain * dmg / 60);
      s.shieldFlash = 0.2;
      N.audio.shieldHit();
      if (s.fuel <= 0) { s.shield = false; g.say('FORCE FIELD COLLAPSED!', C.red); }
      return;
    }
    const who = st && st.turret ? `${st.name}'s ${st.turret.name}` : (st && st.name) || 'station';
    if (st && st.turret && st.turret.phase === 'fire') {
      // A beam burns steadily; it counts as one "hit" (upgrade and thruster rolls) every half second.
      s.hull -= dmg * N.upCut(s, 'armor');
      s.lastDamage = 'station';
      s.lastAttacker = who;
      if (!st.beamRollT || g.time - st.beamRollT > 0.5) { st.beamRollT = g.time; N.audio.hit(); hullHit(g); }
      return;
    }
    s.invuln = 0; // heavy hits always land
    hurtPlayer(g, dmg, 'station', who);
  }

  function hurtPlayer(g, dmg, cause, who, minor) {
    const s = g.ship;
    if (s.respawnT > 0) return; // just continued: untouchable for a few seconds
    if (s.shield) { s.shieldFlash = 0.15; N.audio.shieldHit(); return; }
    if (s.invuln > 0) return;
    s.hull -= dmg * N.upCut(s, 'armor');
    s.lastDamage = cause;
    s.lastAttacker = who || '';
    s.invuln = 0.12;
    N.audio.hit();
    if (!minor) hullHit(g);
  }

  // A mine goes off: everything nearby gets hit.
  // Your mines spare anything that isn't a foe (wingmen, neutral ships, the monster that's adopted you).
  function detonate(g, b) {
    b.life = 0;
    const R = S.mines.blastRadius, mine = b.owner === 'player';
    explode(g, b.x, b.y, 60, C.amber);
    explode(g, b.x, b.y, 30, b.color || C.white);
    N.audio.mineBlast();
    for (const a of g.asteroids) if (!a.dead && Math.hypot(a.x - b.x, a.y - b.y) < R + a.r) breakAsteroid(g, a, 0, 0);
    for (const e of g.enemies) {
      if ((mine ? N.mineFoe(g, b, e) : canHit(b, e)) && Math.hypot(e.x - b.x, e.y - b.y) < R + e.r) damageEnemy(g, e, b.damage, mine ? 'player' : b.shooter);
    }
    if (b.hitsPlayer && Math.hypot(g.ship.x - b.x, g.ship.y - b.y) < R + g.ship.r) hurtPlayer(g, b.damage * S.enemies.damageScale, 'weapons', b.shooterName);
    for (const m of g.monsters) {
      if (m.dead || (mine ? !N.mineFoe(g, b, m) : N.petTruce(g, m, b.shooter))) continue;
      if (Math.hypot(m.x - b.x, m.y - b.y) < R + m.r) N.damageMonster(g, m, b.damage, mine ? 'player' : b.shooter);
    }
  }

  // Your shots hit any ship. A ship's shots hit only what it's aiming at, or ships it's at war with.
  function canHit(b, e) {
    if (e.dead) return false;
    if (b.owner === 'monster') return !!b.shooter && e === b.shooter.target; // spit hits only its prey
    if (b.owner === 'player') return !b.iff || N.mineFoe(game, b, e); // a drone's shots only hurt foes
    const s = b.shooter;
    if (!s || e === s || e.faction === s.faction) return false;
    return e === s.target || N.atWar(s.faction, e.faction);
  }

  function spend(b) {
    if (b.pierce > 0) b.pierce--;
    else b.life = 0;
  }

  // ---------- warp drive ----------
  function tryWarp(g) {
    const W = S.warp, s = g.ship;
    if (g.warpSpool >= 0) return;
    if (g.warpCooldown > 0) {
      g.say(`WARP DRIVE RECHARGING: ${Math.ceil(g.warpCooldown)} SECONDS`, C.amber);
      N.audio.empty();
      return;
    }
    if (s.fuel < N.warpCost(s)) {
      g.say(`WARP NEEDS ${N.warpCost(s)} FUEL`, C.red);
      N.audio.empty();
      return;
    }
    g.warpSpool = W.spoolSeconds;
    g.say('WARP DRIVE SPOOLING...', C.amber);
    N.audio.warpSpool(W.spoolSeconds);
  }

  // A capital ship's warp jump costs several times the fuel.
  N.warpCost = (s) => S.warp.fuelCost * (s.design.capital ? S.flagship.warpFuel : 1);

  function doWarp(g) {
    const W = S.warp, s = g.ship, rng = g.rng;
    N.dronesHome(s); // drones out flying come aboard for the jump
    s.fuel = Math.max(0, s.fuel - N.warpCost(s));
    g.warpCooldown = W.rechargeSeconds;
    g.warpSpool = -1;
    g.warpFlash = 1;
    g.stats.warps = (g.stats.warps || 0) + 1;
    N.audio.warpJump();

    // Everything you knew is gone.
    const wing = g.enemies.filter((e) => e.wingman && !e.dead); // your wingmen jump with you
    g.asteroids = []; g.pods = []; g.pickups = []; g.bullets = []; g.enemies = wing; g.particles = []; g.floaters = [];
    for (const st of g.stations) st.gone = true;
    g.stations = []; g.dockOffer = null; g.dockDeclined = null; g.docking = null; g.dockNow = null; g.monsters = []; g.debris = []; g.vortices = [];
    g.missileShots = []; g.painted = null; g.beamLock = null; g.beamOn = false; g.flashes = []; g.quanta = []; g.hulks = [];

    // You come out at the same speed, heading somewhere random. Totally lost.
    const sp = Math.hypot(s.vx, s.vy), dir = rng.range(0, Math.PI * 2);
    s.vx = Math.cos(dir) * sp;
    s.vy = Math.sin(dir) * sp;
    s.angle = rng.range(0, Math.PI * 2);
    s.invuln = 1.2;
    for (const e of wing) { e.x = s.x + rng.range(-150, 150); e.y = s.y + rng.range(-150, 150); e.vx = s.vx; e.vy = s.vy; e.target = null; e.revenge = null; }
    N.warpTethers(g); // the ones on your line come too; any cut loose are left behind
    g.dir.quiet = 0;
    g.say('WARP JUMP COMPLETE. POSITION UNKNOWN.', C.green);
    // Now and then, somewhere wrong (see world.js POCKETS). Never announced. Only if you could jump out again.
    g.pocket = rng.chance(W.pocketChance) && s.fuel >= N.warpCost(s) ? N.weighted(rng, W.pockets) : null;
    N.hated = g.pocket === 'hated';
    if (g.pocket) g.stats.pockets = (g.stats.pockets || 0) + 1;
    N.newArea(g);

    if (rng.chance(W.tumbleChance)) {
      s.tumble = rng.range(4, 8) * (rng.chance(0.5) ? 1 : -1);
      g.say('SHIP TUMBLING!', C.amber);
    }
    if (rng.chance(W.damageChance)) {
      s.hull -= rng.range(W.damageMin, W.damageMax) * N.upCut(s, 'armor');
      s.lastDamage = 'warp';
      hullHit(g);
      g.say('WARP STRESS: HULL DAMAGED', C.red);
      N.audio.hit();
    }
    if (rng.chance(W.arriveInFieldChance) && N.pocketAllows(g, 'field')) {
      N.director.spawn(g, rng.chance(0.3) ? 'iceField' : 'field', 'here');
      g.say('PROXIMITY ALERT!', C.red);
    }
  }

  // ---------- one step of the game ----------
  function update(dt) {
    const g = game, ship = g.ship, hull0 = ship.hull;
    g.time += dt;
    if (g.banner) g.banner.age += dt;
    g.warpCooldown = Math.max(0, g.warpCooldown - dt);
    g.warpFlash = Math.max(0, g.warpFlash - dt * 1.2);
    if (N.input.pressed('Digit0') || N.input.pressed('Numpad0')) tryWarp(g);
    if (N.input.pressed('MouseRight')) (g.beamMode ? N.beamClick : N.missileClick)(g); // paint a target and fire, or lock and pull
    if (N.input.pressed('KeyT')) N.toggleBeamMode(g); // the right mouse button: tractor beam or missiles
    if (N.input.pressed('KeyX')) { N.beamModeOff(g); N.cycleMissile(g); }
    if (N.input.pressed('KeyG')) N.toggleAutocannon(g);
    if (N.input.pressed('KeyV')) N.useNova(g);
    if (N.input.pressed('KeyR')) N.toggleDrones(g); // drones out, or home
    if (N.input.pressed('KeyB')) N.scanForStation(g); // long-range sensors: a bearing to a friendly station
    if (N.input.pressed('KeyI')) N.factionTags.toggle(g); // faction names under the ships
    if (N.input.pressed('KeyK')) { // self-destruct: SHIFT+K starts the countdown, K (with or without SHIFT) stops it
      if (g.selfDestruct != null) { g.selfDestruct = null; g.say('SELF-DESTRUCT ABORTED', C.green); N.audio.pickup(); }
      else if (N.input.shift()) { g.selfDestruct = S.selfDestruct.seconds; g.say(`SELF-DESTRUCT IN ${S.selfDestruct.seconds} SECONDS. PRESS K TO STOP IT.`, C.red); N.audio.countdown(false); }
    }
    if (g.selfDestruct != null) {
      const was = Math.ceil(g.selfDestruct);
      g.selfDestruct -= dt;
      const now = Math.ceil(g.selfDestruct);
      if (g.selfDestruct <= 0) { g.selfDestruct = null; ship.lastDamage = 'selfdestruct'; ship.hull = 0; } // (die() below)
      else if (now !== was) N.audio.countdown(now <= 3);
    }
    if (g.warpSpool >= 0) {
      g.warpSpool -= dt;
      if (g.warpSpool < 0) doWarp(g);
    }
    N.updateShip(ship, dt, g);
    N.updateTethers(g, dt);
    N.updateNova(g, dt); // a lit Nova Field: untouchable, and it blows apart what it touches
    N.updateModules(g, dt); // nanites patching the hull, a refinery making fuel
    N.missions.update(g, dt); // a job: its targets turning up, the deal still on
    N.updateDrones(g, dt);    // drones out flying
    N.checkMounts(g);         // lost a hard point? the extra weapon goes into the hold
    N.updateTractor(g, dt);   // a station's tractor beam drawing you in to dock
    extraShips(g, dt);        // an extra ship every so many points
    N.updateFlagship(g, dt); // your capital ship (its gunner and crew), or a chance to get one
    N.updateHulks(g, dt);
    g.stats.distance += Math.hypot(ship.vx, ship.vy) * dt;
    N.addStrange(g, Math.hypot(ship.vx, ship.vy) * dt * S.strangeness.perDistance); // roaming makes space stranger
    N.audio.setThrust(ship.thrusting || ship.reversing || ship.strafe !== 0);
    N.director.update(g, dt);
    N.voices.update(g, dt); // now and then, something on screen says something
    N.updateStations(g, dt);
    N.updateMonsters(g, dt);
    N.updateVortices(g, dt);
    for (const m of g.monsters) {
      if (!m.dead && !m.seen && Math.abs(m.x - ship.x) < N.view.w / 2 + m.r && Math.abs(m.y - ship.y) < N.view.h / 2 + m.r) { m.seen = true; N.announceMonster(g, m); N.voices.monster(g, m, 'arrive'); }
    }

    for (const a of g.asteroids) { a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt; }
    N.updateCocoons(g, dt);
    N.updateShapes(g, dt); // strange shapes tumble; charged ones pull or crackle
    for (const p of g.pods) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; }
    for (const d of g.debris) { d.x += d.vx * dt; d.y += d.vy * dt; d.angle += d.spin * dt; }
    N.updateProjectiles(g, dt);
    N.updateMissiles(g, dt);
    if (S.testing && S.testing.tractorBeam && !ship.tractorBeam) { ship.tractorBeam = true; ship.beamTest = true; } // a free one for testing
    else if (ship.beamTest && !(S.testing && S.testing.tractorBeam)) { ship.tractorBeam = false; ship.beamTest = false; }
    N.updateBeam(g, dt); // your tractor beam pulling something in
    if ((g.strangeMax || 0) > (g.stats.strangest || 0)) g.stats.strangest = g.strangeMax; // (saved, unlike strangeness itself)
    const hw = N.view.w / 2, hh = N.view.h / 2;
    for (const e of g.enemies) {
      N.updateEnemy(e, g, dt);
      if (e.capital && !e.dead) N.updateCapital(e, g, dt);
      if (!e.seen && Math.abs(e.x - ship.x) < hw && Math.abs(e.y - ship.y) < hh) {
        e.seen = true;
        N.announce(g, e);
        N.voices.arrive(g, e); // they say something as they come into view
      }
    }
    for (const p of g.pickups) {
      p.noPickup = Math.max(0, (p.noPickup || 0) - dt);
      const dx = ship.x - p.x, dy = ship.y - p.y, d = Math.hypot(dx, dy);
      if (!p.noPickup && !p.dumped && d < 130 && d > 1 && !(supply(p.kind) && roomFor(ship, p.kind) < 0.5)) { // (no room: no pull)
        // Tractor beam: match the canister to your ship's speed, then reel it straight in
        // (a pull alone would just swing it into an orbit around you).
        const reel = Math.min(320, d * 5), k = Math.min(1, 6 * dt);
        p.vx += (ship.vx + (dx / d) * reel - p.vx) * k;
        p.vy += (ship.vy + (dy / d) * reel - p.vy) * k;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.life -= dt; }
    for (const f of g.floaters) { f.y -= 22 * dt; f.life -= dt; }
    for (const m of g.messages) m.age += dt;

    // Shots hit rocks, ships and you
    // With the force field up, you're a bigger bubble that bounces things off.
    const body = { x: ship.x, y: ship.y, r: ship.shield ? S.shield.radius : ship.r };
    const touching = (b, o, extra = 0) => {
      const dx = b.x - o.x, dy = b.y - o.y, rr = o.r + b.r + extra;
      return dx * dx + dy * dy < rr * rr;
    };
    for (const b of g.bullets) {
      if (b.life <= 0) continue;
      if (b.proj === 'mine') {
        if (b.age < S.mines.armSeconds) continue; // arming
        const mine = b.owner === 'player'; // yours only go off against foes
        const trip = g.asteroids.some((a) => !a.dead && touching(b, a, 6)) ||
          g.enemies.some((e) => (mine ? N.mineFoe(g, b, e) : canHit(b, e)) && touching(b, e, 6)) || (b.hitsPlayer && touching(b, body, 6)) ||
          g.monsters.some((m) => !m.dead && !(m.egg > 0) && (!mine || N.mineFoe(g, b, m)) && touching(b, m, 6));
        if (trip) detonate(g, b);
        continue;
      }
      for (const a of g.asteroids) {
        if (a.dead || b.life <= 0) continue;
        if (touching(b, a)) breakAsteroid(g, a, b.vx - a.vx, b.vy - a.vy), spend(b);
      }
      if (b.life <= 0) continue;
      for (const e of g.enemies) {
        if (b.life <= 0) break;
        if (canHit(b, e) && touching(b, e)) damageEnemy(g, e, b.damage, b.owner === 'player' ? 'player' : b.shooter), spend(b);
      }
      // Monsters: anyone's shots hurt them. A serpent's head takes double damage.
      for (const m of g.monsters) {
        if (b.life <= 0) break;
        if (m.dead || m.egg > 0) continue;
        if (b.owner === 'monster' && (!b.shooter || b.shooter.target !== m)) continue; // spit only hits the monster it's aimed at
        if (b.iff && !N.mineFoe(g, b, m)) continue; // a drone's shots pass your pet by
        if (b.owner !== 'player' && N.petTruce(g, m, b.shooter)) continue; // a friendly station's shots pass your monster by
        const who = b.owner === 'player' ? 'player' : b.shooter;
        if (touching(b, m)) { N.damageMonster(g, m, b.damage * (m.segments ? 2 : 1), who); spend(b); continue; }
        if (m.segments) for (const sg of m.segments) {
          if (touching(b, sg)) { N.damageMonster(g, m, b.damage, who); spend(b); break; }
        }
      }
      if (b.life > 0 && b.hitsPlayer && touching(b, body)) {
        if (b.heavy) stationHitPlayer(g, b.damage, b.shooter);
        else if (b.owner === 'monster') hurtPlayer(g, b.damage * S.monsters.damageScale, 'monster', b.shooterName);
        else hurtPlayer(g, b.damage * S.enemies.damageScale, 'weapons', b.shooterName);
        b.life = 0;
      }
    }

    // Monster bodies are solid: you bounce off (their bites are what hurt).
    for (const m of g.monsters) {
      if (m.dead || m.type === 'mite') continue; // swarms flit around you
      const parts = m.segments ? [m, ...m.segments] : [m];
      for (const pt of parts) {
        const dx = ship.x - pt.x, dy = ship.y - pt.y, d = Math.hypot(dx, dy), rr = (pt.r || m.r) + body.r;
        if (d >= rr || d === 0) continue;
        const nx = dx / d, ny = dy / d, vn = (ship.vx - m.vx) * nx + (ship.vy - m.vy) * ny;
        if (vn < 0) { ship.vx -= vn * nx; ship.vy -= vn * ny; } // you stop against it; it doesn't fling you
        ship.x = pt.x + nx * rr; ship.y = pt.y + ny * rr;
      }
    }

    // Ramming other ships hurts both of you.
    for (const e of g.enemies) {
      if (e.dead || e.wingman || e.courier) continue; // your wingmen (and a freighter bringing you a prize) fly alongside, no bumping
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.hypot(dx, dy), rr = e.r * 0.8 + body.r;
      if (d >= rr || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const rvx = ship.vx - e.vx, rvy = ship.vy - e.vy, vn = rvx * nx + rvy * ny;
      if (vn > 0) { ship.vx -= 1.2 * vn * nx; ship.vy -= 1.2 * vn * ny; e.vx += 0.8 * vn * nx; e.vy += 0.8 * vn * ny; }
      ship.x = e.x - nx * rr; ship.y = e.y - ny * rr;
      if (ship.invuln <= 0 && Math.hypot(rvx, rvy) > S.enemies.ramSpeed) {
        hurtPlayer(g, S.enemies.ramDamage, 'ram', e.name);
        ship.invuln = 0.6;
        damageEnemy(g, e, S.enemies.ramDamage * 2, 'player');
      }
    }

    // Ship hits rocks: a gentle bump is free, a fast one hurts.
    for (const a of g.asteroids) {
      if (a.dead) continue;
      const dx = a.x - ship.x, dy = a.y - ship.y, d = Math.hypot(dx, dy);
      const rr = a.r * 0.85 + body.r;
      if (d >= rr || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const rvx = ship.vx - a.vx, rvy = ship.vy - a.vy;
      const rel = Math.hypot(rvx, rvy);
      const vn = rvx * nx + rvy * ny;
      if (vn > 0) { ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny; }
      ship.x = a.x - nx * rr;
      ship.y = a.y - ny * rr;
      if (ship.shield && rel > S.hull.minCrashSpeed) { ship.shieldFlash = 0.15; N.audio.shieldHit(); }
      else if (rel > S.hull.minCrashSpeed && ship.invuln <= 0) {
        const weight = [1.5, 1, 0.6][a.size] || 1;
        ship.hull -= (rel - S.hull.minCrashSpeed) * S.hull.crashDamagePerSpeed * weight * N.upCut(ship, 'armor');
        ship.lastDamage = 'collision';
        ship.invuln = 0.6;
        hullHit(g);
        N.audio.hit();
        g.say('HULL IMPACT!', C.red);
        breakAsteroid(g, a, rvx, rvy);
      }
    }

    // Other ships hit rocks too: a gentle bump is free, a fast one hurts and shatters the rock.
    for (const e of g.enemies) {
      if (e.dead) continue;
      for (const a of g.asteroids) {
        if (a.dead) continue;
        const dx = a.x - e.x, dy = a.y - e.y, rr = a.r * 0.85 + e.r * 0.8;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
        const rvx = e.vx - a.vx, rvy = e.vy - a.vy, rel = Math.hypot(rvx, rvy), vn = rvx * nx + rvy * ny;
        if (vn > 0) { e.vx -= 1.6 * vn * nx; e.vy -= 1.6 * vn * ny; }
        e.x = a.x - nx * rr;
        e.y = a.y - ny * rr;
        if (rel > S.hull.minCrashSpeed && e.bumpT <= 0) {
          const weight = [1.5, 1, 0.6][a.size] || 1;
          e.bumpT = 0.5;
          breakAsteroid(g, a, rvx, rvy);
          if (!e.courier) damageEnemy(g, e, (rel - S.hull.minCrashSpeed) * S.hull.crashDamagePerSpeed * weight * S.enemies.crashDamageScale, 'rock'); // a freighter on a delivery is built for it
          break;
        }
      }
    }

    // Stations: solid. Crash into one and it hurts like a rock; shoot one and its owners take it badly.
    for (const st of g.stations) for (const part of N.stationParts(st)) { // a complex: every module is solid
      const push = (o, rad) => { // bounce o off the station; returns the closing speed
        const dx = o.x - part.x, dy = o.y - part.y, d = Math.hypot(dx, dy), rr = part.r * 0.95 + rad;
        if (d >= rr || d === 0) return -1;
        const nx = dx / d, ny = dy / d, rvx = o.vx - st.vx, rvy = o.vy - st.vy, vn = rvx * nx + rvy * ny;
        if (vn < 0) { o.vx -= 1.6 * vn * nx; o.vy -= 1.6 * vn * ny; }
        o.x = part.x + nx * rr; o.y = part.y + ny * rr;
        return Math.hypot(rvx, rvy);
      };
      const rel = push(ship, body.r);
      if (rel > S.hull.minCrashSpeed) {
        if (ship.shield) { ship.shieldFlash = 0.15; N.audio.shieldHit(); }
        else if (ship.invuln <= 0) {
          ship.hull -= (rel - S.hull.minCrashSpeed) * S.hull.crashDamagePerSpeed * 1.5 * N.upCut(ship, 'armor');
          ship.lastDamage = 'collision';
          ship.invuln = 0.6;
          N.audio.hit();
          g.say('HULL IMPACT!', C.red);
          hullHit(g);
        }
      }
      for (const e of g.enemies) if (!e.parked && !e.dead) push(e, e.r * 0.8);
      for (const a of g.asteroids) {
        if (a.dead) continue;
        const hit = push(a, a.r * 0.85);
        if (hit > 30) { // a rock slamming into the station damages it and shatters
          N.damageStation(g, st, S.stations.rockDamage[a.size] || 10, null);
          breakAsteroid(g, a, 0, 0);
        }
      }
      for (const b of g.bullets) {
        if (b.life <= 0 || b.shooter === st || (b.shooter && b.shooter.station === st)) continue; // its own guns' shots
        if (Math.hypot(b.x - part.x, b.y - part.y) < part.r * 0.9) {
          b.life = 0;
          if (b.iff) continue; // a drone's stray shot: absorbed, no harm meant
          if (b.owner === 'player') N.damageStation(g, st, b.damage, 'player');
          else if (b.shooter && b.shooter !== st && N.atWar(b.shooter.faction, st.faction)) N.damageStation(g, st, b.damage, null);
        }
      }
    }

    // Salvage: fly into pods and canisters
    for (const p of g.pods) {
      if (Math.hypot(p.x - ship.x, p.y - ship.y) < p.r + ship.r + 4 || N.towTouches(ship, p, p.r)) {
        // Take what fits; whatever doesn't stays in the pod, floating (the user's call: a full hold means leaving things).
        if (!Object.keys(p.contents).some((k) => p.contents[k] >= 0.5 && roomFor(ship, k) >= 0.5)) { holdFull(g, p, p.x, p.y); continue; }
        let i = 0;
        const parts = [];
        for (const kind in p.contents) {
          const got = give(g, kind, p.contents[kind], p.x, p.y, i * 16);
          if (got >= 0.5) parts.push(`${Math.round(got)} ${N.KIND[kind].label}`);
          p.contents[kind] -= got;
          if (p.contents[kind] < 0.5) delete p.contents[kind];
          i++;
        }
        const left = Object.keys(p.contents).length > 0;
        if (!p.opened) { // the first time it's opened: the rare extras
          p.opened = true;
          g.stats.pods++;
          rollUpgrade(g, p.x, p.y, p.vx, p.vy);
          if (g.rng.chance(S.missiles.podChance)) { const r = N.rollMissiles(g.rng); N.spawnMissiles(g, p.x, p.y, p.vx, p.vy, r.type, r.n); }
        }
        if (!left) p.dead = true;
        else p.fullT = g.time + 1.5; // (don't shout HOLD FULL straight after taking what fitted)
        g.say(`SALVAGED A CARGO POD: ${parts.join(', ')}${left ? '. HOLD FULL: THE REST STAYS IN THE POD.' : ''}`, C.amber);
        N.audio.pickup();
      }
    }
    for (const p of g.pickups) {
      if (p.life > 0 && !p.noPickup && (Math.hypot(p.x - ship.x, p.y - ship.y) < p.r + ship.r + 4 || N.towTouches(ship, p, p.r))) {
        if (supply(p.kind) && roomFor(ship, p.kind) < 0.5) { holdFull(g, p, p.x, p.y); continue; } // no room: it stays out there
        const life = p.life;
        p.life = 0;
        if (p.kind === 'upgrade') { if (!takeUpgrade(g, p)) continue; }
        else if (p.kind === 'weapon') { if (!takeWeapon(g, p)) { p.life = Math.max(p.life, 30); continue; } }
        else if (p.kind === 'missile') N.takeMissiles(g, p);
        else if (p.kind === 'nova') N.takeNova(g, p);
        else {
          const got = give(g, p.kind, p.amount, p.x, p.y);
          if (p.amount - got >= 0.5) { p.amount -= got; p.life = life; p.fullT = g.time + 1.5; } // the rest stays in the canister
        }
        N.audio.pickup();
      }
    }

    // Forget space that's far behind. It will never come back.
    const bx = (S.space.rememberScreens * N.view.w) / 2, by = (S.space.rememberScreens * N.view.h) / 2;
    const near = (o) => Math.abs(o.x - ship.x) < bx && Math.abs(o.y - ship.y) < by;
    g.asteroids = g.asteroids.filter((a) => !a.dead && near(a));
    g.pods = g.pods.filter((p) => !p.dead && near(p));
    g.debris = g.debris.filter(near);
    g.hulks = (g.hulks || []).filter(near);
    g.vortices = g.vortices.filter(near);
    const sx = (S.space.stationRememberScreens * N.view.w) / 2, sy = (S.space.stationRememberScreens * N.view.h) / 2;
    for (const st of g.stations) if (Math.abs(st.x - ship.x) >= sx || Math.abs(st.y - ship.y) >= sy) st.gone = true; // stations are kept further
    g.stations = g.stations.filter((st) => !st.gone);
    g.enemies = g.enemies.filter((e) => !e.dead && (near(e) || e.wingman || (e.parked && !e.parked.gone) || (e.reinforce && !e.reinforce.gone))); // a remembered station keeps its guards
    g.monsters = g.monsters.filter((m) => !m.dead && near(m));
    g.pickups = g.pickups.filter((p) => p.life > 0 && near(p));
    g.bullets = g.bullets.filter((b) => b.life > 0);
    g.particles = g.particles.filter((p) => p.life > 0);
    g.floaters = g.floaters.filter((f) => f.life > 0);

    warnings(g);

    if (ship.respawnT > 0) { ship.respawnT -= dt; ship.invuln = Math.max(ship.invuln, 0.05); ship.hull = Math.max(ship.hull, hull0); } // (crashes, hunger, anything)
    if (ship.hull <= 0) return die(g);

    g.saveTimer += dt;
    if (g.saveTimer >= S.saveEverySeconds) { g.saveTimer = 0; N.save.write(g); }
  }

  function warnings(g) {
    const s = g.ship, f = g.flags;
    if (s.pulse < S.pulse.perShot && !f.pulseOut) { f.pulseOut = true; g.say('PULSE CELLS DRAINED. RECHARGING...', C.amber); }
    else if (s.pulse > N.maxOf(s, 'pulse') * 0.25) f.pulseOut = false;
    for (const kind of ['fuel', 'food', 'water']) {
      const frac = s[kind] / N.maxOf(s, kind);
      const label = N.KIND[kind].label;
      if (frac < S.warnings.lowFraction && !f['low_' + kind]) {
        f['low_' + kind] = true;
        g.say(`WARNING: ${label} LOW`, C.amber);
        N.audio.warn();
      } else if (frac > S.warnings.lowFraction + 0.05) {
        f['low_' + kind] = false;
      }
      if (s[kind] <= 0 && !f['out_' + kind]) {
        f['out_' + kind] = true;
        const text = {
          fuel: 'FUEL EXHAUSTED. DRIFTING.',
          food: 'RATIONS GONE. THE CREW IS STARVING.',
          water: 'WATER GONE. THE CREW IS DYING OF THIRST.',
        }[kind];
        g.say(text, C.red);
        N.audio.warn();
      } else if (s[kind] > 0) {
        f['out_' + kind] = false;
      }
    }
    const hullFrac = s.hull / N.maxOf(s, 'hull');
    if (hullFrac < 0.25 && !f.lowHull) { f.lowHull = true; g.say('WARNING: HULL CRITICAL', C.red); N.audio.warn(); }
    else if (hullFrac > 0.3) f.lowHull = false;
  }

  function die(g) {
    state = 'dead';
    deadT = 0;
    deathCause = {
      collision: 'The hull gave way in a collision.',
      starvation: 'The crew starved in the dark.',
      thirst: 'The crew ran out of water.',
      warp: 'The warp drive tore the ship apart.',
      weapons: `Shot down by the ${g.ship.lastAttacker || 'unknown ship'}.`,
      vortex: 'Torn apart in the heart of a gravity well.',
      spark: 'Burned out by the crackle of a charged shape.',
      missile: 'Caught in the blast of your own missile.',
      monster: `Eaten by the ${g.ship.lastAttacker || 'thing in the dark'}.`,
      station: `Blasted apart by the ${g.ship.lastAttacker || 'station'}.`,
      ram: `Rammed to pieces by the ${g.ship.lastAttacker || 'unknown ship'}.`,
      selfdestruct: 'The captain set off the self-destruct.',
    }[g.ship.lastDamage] || 'The ship went silent.';
    g.alive = false;
    g.say(`THE ${g.ship.design.name.toUpperCase()} IS LOST. ${deathCause.toUpperCase()}`, C.red); // the last line of the log
    g.banner = null;
    explode(g, g.ship.x, g.ship.y, 60, C.white);
    explode(g, g.ship.x, g.ship.y, 40, C.amber);
    if (g.ship.lastDamage === 'selfdestruct') { // she goes up in a bigger way
      explode(g, g.ship.x, g.ship.y, 110, C.red);
      g.warpFlash = Math.max(g.warpFlash, 0.4);
    }
    N.audio.setThrust(false);
    N.audio.death();
    N.save.clear(); // if you die, you die (a continue saves you again)
    // Lives (the user's design): CONTINUE? while you have ships left; after the last, GAME OVER (a continue costs
    // half your score). Saying no ends the run: the death screen and the high scores.
    g.stats.lives = g.stats.lives ?? S.lives.start;
    if (g.stats.hardcore) { endRun(g); return; } // HARDCORE: no continue, straight to the score
    state = g.stats.lives > 1 ? 'lifelost' : 'gameover';
  }

  // The run really is over: the death screen, the score, the high-score board.
  function endRun(g) {
    state = 'dead';
    deadT = 0;
    const { parts, total, mult, startHold, debt, continues, hardcore } = N.scoreParts(g), board = g.stats.board ?? N.stability.index;
    const rank = N.scores.rank(board, total);
    hiscore = { parts, total, mult, startHold, debt, continues, hardcore, board, rank, name: '', naming: rank >= 0 && N.pilotNames.ask, place: -1 };
    if (rank >= 0 && !N.pilotNames.ask) hiscore.place = N.scores.add(board, N.scores.entryFor(g, '', deathCause)); // ship name only: no question
  }

  // Extra ships (the user's schedule, old arcade style): the n-th comes at extraFirst, then each mark doubles
  // (5,000, 10,000, 20,000, 40,000...). Counted, so a continue that halves the score doesn't hand the same one out
  // twice: you climb back past the next mark.
  N.extraShipMark = function (n) { // the score the n-th extra ship (1, 2, 3...) comes at
    const L = S.lives;
    return Math.round(L.extraFirst * Math.pow(L.extraFactor, n - 1));
  };
  function extraShips(g, dt) {
    if (g.stats.hardcore) return; // HARDCORE: no free ships
    g.extraT = (g.extraT || 0) - dt;
    if (g.extraT > 0) return;
    g.extraT = 0.5;
    const total = N.scoreParts(g).total;
    while (total >= N.extraShipMark((g.stats.bonusShips || 0) + 1)) {
      g.stats.bonusShips = (g.stats.bonusShips || 0) + 1;
      g.stats.lives = (g.stats.lives ?? S.lives.start) + 1;
      g.say(`EXTRA SHIP!  (${N.extraShipMark(g.stats.bonusShips).toLocaleString()} POINTS)`, C.gold);
      g.floaters.push({ x: g.ship.x, y: g.ship.y - 34, text: 'EXTRA SHIP', color: C.gold, life: 2.5 });
      N.audio.extraShip();
    }
  }

  // CONTINUE: the same ship (everything you own) in a fresh stretch of space, briefly untouchable.
  // paid: after GAME OVER, it costs half the score so far.
  function respawn(g, paid) {
    const s = g.ship, L = S.lives, rng = g.rng;
    if (paid) {
      const cost = Math.floor(N.scoreParts(g).total * L.continueCost);
      g.stats.scoreDebt = (g.stats.scoreDebt || 0) + cost;
      g.stats.continues = (g.stats.continues || 0) + 1;
    } else g.stats.lives--;
    // Everything that was here is gone (as after a warp). Your wingmen and tether ships aren't: they made it out too.
    N.dronesHome(s);
    const wing = g.enemies.filter((e) => e.wingman && !e.dead);
    g.asteroids = []; g.pods = []; g.pickups = []; g.bullets = []; g.enemies = wing; g.particles = []; g.floaters = [];
    for (const st of g.stations) st.gone = true;
    g.stations = []; g.dockOffer = null; g.dockDeclined = null; g.docking = null; g.dockNow = null; g.monsters = []; g.debris = []; g.vortices = [];
    g.missileShots = []; g.painted = null; g.beamLock = null; g.beamOn = false; g.flashes = []; g.quanta = []; g.hulks = [];
    g.beacon = null; g.pocket = null; N.hated = false;
    for (const e of wing) { e.x = s.x + rng.range(-150, 150); e.y = s.y + rng.range(-150, 150); e.vx = 0; e.vy = 0; e.target = null; e.revenge = null; }
    // A ship back in one piece, with something in the tanks.
    s.vx = 0; s.vy = 0; s.tumble = 0; s.shield = false; s.novaT = 0;
    s.hull = N.maxOf(s, 'hull');
    for (const k of ['fuel', 'food', 'water']) s[k] = Math.max(s[k], N.maxOf(s, k) * L.minSupplies);
    for (const k in s.broken) s.broken[k] = false;
    s.invuln = L.safeSeconds; s.respawnT = L.safeSeconds; s.lastDamage = ''; s.lastAttacker = '';
    g.alive = true;
    g.dir.quiet = 0;
    N.newArea(g); // a new stretch of space (a job you were on is lost with it)
    const left = g.stats.lives;
    g.say(paid ? `CONTINUE: THE SCORE IS HALVED. ONE MORE SHIP.` : `A NEW START. ${left} SHIP${left > 1 ? 'S' : ''} LEFT, THIS ONE INCLUDED.`, C.gold);
    N.audio.warpJump();
    state = 'playing';
    N.save.write(g);
  }

  function pause() {
    state = 'paused';
    N.audio.setThrust(false);
    N.save.write(game);
  }

  // ---------- main loop ----------
  let last = performance.now();
  // The game never freezes on an error: it notes it, shows it briefly, and keeps running.
  let lastError = null;
  function frame(now) {
    try {
      frameBody(now);
    } catch (err) {
      lastError = { msg: String(err && err.message || err), where: String(err && err.stack || '').split(String.fromCharCode(10))[1] || '', t: clock };
      console.error('DriftWarp error:', err);
      N.input.endFrame();
    }
    if (lastError && clock - lastError.t < 12) {
      try {
        ctx.save();
        ctx.setTransform(Math.min(2, window.devicePixelRatio || 1), 0, 0, Math.min(2, window.devicePixelRatio || 1), 0, 0);
        ctx.shadowBlur = 0;
        ctx.font = '13px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff4444';
        ctx.fillText(`Something went wrong (the game kept going): ${lastError.msg}`, N.view.w / 2, 40);
        ctx.fillStyle = '#8a94a6';
        ctx.fillText(lastError.where.trim(), N.view.w / 2, 58);
        ctx.restore();
      } catch (e) { /* never let the warning itself stop the game */ }
    }
    requestAnimationFrame(frame);
  }

  function frameBody(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const inp = N.input;
    if (game && game.ship && state !== 'dead') { // high scores: count every credit you earn (sales, jobs, pay...)
      const c = game.ship.credits;
      if (game.lastCredits != null && c > game.lastCredits) game.stats.earned = (game.stats.earned || 0) + (c - game.lastCredits);
      game.lastCredits = c;
    }

    // M switches between keyboard aim and mouse aim (on the title screen or while flying).
    if ((state === 'title' || state === 'playing') && inp.pressed('KeyM')) {
      inp.setMouseAim(!inp.mouseAim);
      if (game && state === 'playing') {
        game.say(inp.mouseAim
          ? 'MOUSE AIM ON: THE SHIP POINTS AT YOUR MOUSE. W/S THRUST AND BRAKE, A/D SLIDE, CLICK TO FIRE.'
          : 'KEYBOARD AIM ON: A/D TURN, ARROWS OR Q/E SLIDE, SPACE FIRES.');
      }
    }
    canvas.style.cursor = inp.mouseAim && state === 'playing' ? 'none' : 'default';

    // The theme: on the title screen, on the death screen once the explosion has died down (and while you read
    // the log of the run you just lost), and while you're docked at a station: the one place out here that feels
    // safe. Needs sound unlocked by a click or a key.
    const lostRun = (state === 'dead' && deadT > S.sound.musicAfterDeath) || (state === 'log' && logReturn === 'dead');
    const naming = state === 'dead' && hiscore && hiscore.naming; // typing a name for the high scores: letters are letters
    const titleLike = state === 'title' || state === 'scores' || state === 'scorelog';
    const atStation = state === 'docked' && game && game.docked && !game.docked.isShip; // a trader's ship isn't a harbour
    if ((state === 'title' || state === 'dead' || atStation) && !naming && inp.pressed('KeyO')) N.music.toggle(); // music on / off, remembered
    if (state === 'title' || (state === 'dead' && deadT > 1.5 && !naming)) N.titleCrewInput(inp); // C or controller A: one or two players
    if (titleLike || lostRun || atStation) N.music.start();
    else N.music.stop();
    if (state === 'title') {
      const saved = N.save.read();
      // A saved ship's space and mode are locked in (the user's call): the title shows them and won't change them.
      N.stability.locked = saved ? N.stability.of(saved) : null;
      // The options: Up / Down picks one, Left / Right changes it.
      const rows = N.titleRows(), M = N.titleMenu;
      M.row = Math.min(M.row, rows.length - 1);
      const dir = inp.pressed('ArrowLeft') ? -1 : inp.pressed('ArrowRight') ? 1 : 0;
      if (dir) {
        const row = rows[M.row];
        if (row === 'space' && !saved) N.stability.step(dir);                                    // how stable space is: the difficulty
        else if (row === 'mode' && !saved && N.hardcore.on !== (dir > 0)) N.hardcore.toggle();     // normal, or HARDCORE (one ship, x2)
        else if (row === 'ship' && N.startCapital.on !== (dir > 0)) N.startCapital.toggle(); // earned it: start in a capital ship
        else if (row === 'crew' && N.crew.two !== (dir > 0)) N.crew.toggle();               // one player, or two (a gunner)
        else if (row === 'names' && N.pilotNames.ask !== (dir < 0)) N.pilotNames.toggle();  // high scores: ask a name, or ship only
      }
      if (inp.pressed('ArrowUp')) M.row = Math.max(0, M.row - 1);
      if (inp.pressed('ArrowDown')) M.row = Math.min(rows.length - 1, M.row + 1);
      if (inp.pressed('Enter')) {
        newGame(saved);
        state = 'playing';
        abandonArmed = false;
      } else if (saved && inp.pressed('KeyN')) {
        if (abandonArmed) { // gone: back to an open title screen, to choose the space and mode for the next ship
          N.save.clear();
          abandonArmed = false;
        } else {
          abandonArmed = true;
        }
      } else if (inp.pressed('KeyH')) { state = 'scores'; scoresView = { board: N.stability.index, sel: 0 }; } // the high scores
    } else if (state === 'playing') {
      if (inp.pressed('KeyP') || inp.pressed('Escape')) pause();
      else if (inp.pressed('KeyL')) { logReturn = 'playing'; logScroll = 0; state = 'log'; N.audio.setThrust(false); N.audio.setShieldHum(false); }
      else if (inp.pressed('KeyJ')) { cargoReturn = 'playing'; game.cargoMsg = ''; game.cargoMode = 'ship'; state = 'cargo'; N.audio.setThrust(false); N.audio.setShieldHum(false); }
      else {
        update(dt);
        if (state === 'playing' && inp.pressed('KeyH')) {
          const e = N.hailable(game);
          if (!e) game.say('NO SHIP IN HAILING RANGE', C.dim);
          else if (N.openHail(game, e)) {
            state = 'hail';
            N.audio.setThrust(false);
            N.audio.setShieldHum(false);
          }
        }
        // A crippled capital ship alongside (board her), or a derelict one (wake her up).
        if (state === 'playing' && game.boardOffer && inp.pressed('KeyY')) N.board(game);
        else if (state === 'playing' && game.hulkOffer && inp.pressed('KeyY')) N.restartHulk(game);
        const st = game.dockNow; // the tractor beam brought you in (stations.js): you're docked
        if (state === 'playing' && st) {
          game.dockNow = null; game.docking = null; // (no beam left holding you once you're in)
          state = 'docked';
          game.docked = st;
          game.ship.vx = st.vx; game.ship.vy = st.vy;
          game.ship.shield = false;
          game.tradeMode = 'sell';
          game.tradePage = 'goods';
          const forSale = Object.values(st.stock).reduce((a, b) => a + b, 0);
          game.tradeMsg = `Welcome to the ${st.name}.` +
            (forSale ? ` We have ${forSale} upgrade module${forSale > 1 ? 's' : ''} for sale: press U.` : '') +
            (st.capitalForSale ? ' And... a capital ship. For sale. (S)' : st.shipForSale ? ' And a ship for sale (S).' : '');
          game.shipConfirm = null;
          N.missions.onDock(game, st); // pay for a job done, or maybe offer one
          N.audio.setThrust(false);
          N.audio.setShieldHum(false);
          N.audio.docked();
          N.save.write(game);
        }
      }
    } else if (state === 'hail') {
      const h = game.hail, e = h.ship;
      if (inp.pressed('Escape') || inp.pressed('KeyH')) { state = 'playing'; game.hail = null; }
      else if (inp.pressed('KeyT')) {
        e.shop.x = e.x; e.shop.y = e.y; e.shop.vx = e.vx; e.shop.vy = e.vy;
        game.docked = e.shop;
        game.tradeMode = 'sell';
        game.tradePage = 'goods';
        game.tradeMsg = `Trading with the ${e.name}. Small hold, steep prices.`;
        state = 'docked';
      } else if (inp.pressed('KeyW')) N.hireWingman(game);
    } else if (state === 'docked' && game.docked && game.docked.isShip) {
      if (N.trade.handleKeys(game, inp) === 'undock') { state = 'playing'; game.docked = null; game.hail = null; }
    } else if (state === 'docked') {
      if (N.trade.handleKeys(game, inp) === 'undock') {
        const st = game.docked, s = game.ship;
        s.vx = st.vx; s.vy = st.vy; // you leave at rest beside the station: nothing moves until you thrust (the user's call)
        game.dockDeclined = st;
        game.docking = null; game.dockNow = null; // nothing pulls you straight back in
        game.docked = null;
        game.say(`UNDOCKED FROM THE ${st.name.toUpperCase()}.`);
        state = 'playing';
        N.save.write(game);
      }
    } else if (state === 'log') {
      const page = Math.max(5, Math.floor((N.view.h - 190) / 20));
      const maxScroll = Math.max(0, game.log.length - page);
      if (inp.pressed('ArrowUp') || inp.pressed('KeyW')) logScroll++;
      if (inp.pressed('ArrowDown') || inp.pressed('KeyS')) logScroll--;
      if (inp.pressed('PageUp')) logScroll += page;
      if (inp.pressed('PageDown')) logScroll -= page;
      if (inp.pressed('Home')) logScroll = maxScroll;
      if (inp.pressed('End')) logScroll = 0;
      logScroll -= inp.wheel() * 3;
      logScroll = Math.max(0, Math.min(maxScroll, logScroll));
      if (inp.pressed('KeyL') || inp.pressed('Escape')) state = logReturn;
    } else if (state === 'cargo') { // the cargo screen: the game is frozen while it's open
      if (cargoKeys(game, inp)) state = cargoReturn;
    } else if (state === 'paused') {
      if (inp.pressed('KeyL')) { logReturn = 'paused'; logScroll = 0; state = 'log'; }
      else if (inp.pressed('KeyJ')) { cargoReturn = 'paused'; game.cargoMsg = ''; game.cargoMode = 'ship'; state = 'cargo'; }
      else if (inp.pressed('KeyK')) state = 'keys';
      else if (inp.pressed('KeyP') || inp.pressed('Escape') || inp.pressed('Enter')) state = 'playing';
    } else if (state === 'keys') { // the keyboard shortcuts page, from the pause screen
      if (inp.pressed('KeyK') || inp.pressed('Escape')) state = 'paused';
      else if (inp.pressed('KeyP')) state = 'playing';
    } else if (state === 'scores') { // the boards: Left / Right picks one, Up / Down a ship, Enter reads its log
      const n = S.stability.choices.length, b = N.scores.load().boards[scoresView.board] || [];
      if (inp.pressed('ArrowLeft')) { scoresView.board = (scoresView.board + n - 1) % n; scoresView.sel = 0; }
      if (inp.pressed('ArrowRight')) { scoresView.board = (scoresView.board + 1) % n; scoresView.sel = 0; }
      if (inp.pressed('ArrowUp')) scoresView.sel = Math.max(0, scoresView.sel - 1);
      if (inp.pressed('ArrowDown')) scoresView.sel = Math.min(Math.max(0, b.length - 1), scoresView.sel + 1);
      if ((inp.pressed('Enter') || inp.pressed('NumpadEnter')) && b[scoresView.sel]) { state = 'scorelog'; logScroll = 0; }
      else if (inp.pressed('Escape') || inp.pressed('KeyH')) state = 'title';
    } else if (state === 'scorelog') { // a ship's log from the high scores
      const e = (N.scores.load().boards[scoresView.board] || [])[scoresView.sel], len = e ? e.log.length : 0;
      const page = Math.max(5, Math.floor((N.view.h - 190) / 20)), maxScroll = Math.max(0, len - page);
      if (inp.pressed('ArrowUp') || inp.pressed('KeyW')) logScroll++;
      if (inp.pressed('ArrowDown') || inp.pressed('KeyS')) logScroll--;
      if (inp.pressed('PageUp')) logScroll += page;
      if (inp.pressed('PageDown')) logScroll -= page;
      if (inp.pressed('Home')) logScroll = maxScroll;
      if (inp.pressed('End')) logScroll = 0;
      logScroll -= inp.wheel() * 3;
      logScroll = Math.max(0, Math.min(maxScroll, logScroll));
      if (!e || inp.pressed('KeyL') || inp.pressed('Escape') || inp.pressed('Enter')) state = 'scores';
    } else if (state === 'lifelost' || state === 'gameover') { // CONTINUE? (Y / N), after a moment
      deadT += dt;
      for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.life -= dt; }
      game.particles = game.particles.filter((p) => p.life > 0);
      for (const a of game.asteroids) { a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt; }
      if (deadT > 1.5 && (inp.pressed('KeyY') || inp.pressed('Enter'))) respawn(game, state === 'gameover');
      else if (deadT > 1.5 && (inp.pressed('KeyN') || inp.pressed('Escape'))) endRun(game);
    } else if (state === 'dead' && naming && deadT > 1.5) { // a high score: type a name, Enter puts it on the board
      deadT += dt;
      for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.life -= dt; }
      game.particles = game.particles.filter((p) => p.life > 0);
      const max = S.scores.nameLength;
      for (const ch of inp.typed()) if (/[A-Za-z0-9 .'_-]/.test(ch) && hiscore.name.length < max) hiscore.name += ch;
      if (inp.pressed('Backspace')) hiscore.name = hiscore.name.slice(0, -1);
      if (inp.pressed('Enter') || inp.pressed('NumpadEnter') || inp.pressed('Escape')) { // (Esc: no name, the ship's is enough)
        const name = inp.pressed('Escape') ? '' : hiscore.name.trim();
        hiscore.place = N.scores.add(hiscore.board, N.scores.entryFor(game, name, deathCause));
        hiscore.naming = false;
        N.audio.upgradeChime();
      }
    } else if (state === 'dead') {
      deadT += dt;
      // The wreckage keeps drifting while you read the screen.
      for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.life -= dt; }
      for (const a of game.asteroids) { a.x += a.vx * dt; a.y += a.vy * dt; a.angle += a.spin * dt; }
      for (const e of game.enemies) { e.x += e.vx * dt; e.y += e.vy * dt; }
      N.updateMonsters(game, dt); // they don't stop for your death
      game.particles = game.particles.filter((p) => p.life > 0);
      if (deadT > 1.5 && inp.pressed('KeyL')) { logReturn = 'dead'; logScroll = 0; state = 'log'; } // look back on the run
      else if (deadT > 1.5 && inp.pressed('Enter')) {
        newGame(null);
        state = 'playing';
      } else if (deadT > 1.5 && inp.pressed('Escape')) { // back to the title screen: pick the space (and the rest) again
        state = 'title';
        N.titleMenu.row = 0;
        abandonArmed = false;
      }
    }

    N.draw.frame(state, titleLike ? null : game, clock, {
      hiscore,
      scoresView,
      hasSave: state === 'title' && !!N.save.read(),
      savedHardcore: state === 'title' && N.save.read() ? !!(N.save.read().stats || {}).hardcore : null, // (its mode is locked in)
      abandonArmed,
      cause: deathCause,
      deadT,
      logScroll,
    });
    inp.endFrame();
  }

  // Save when the window is hidden or closed.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') pause();
  });
  addEventListener('beforeunload', () => {
    if (game && (state === 'playing' || state === 'paused' || state === 'keys' || state === 'cargo' || state === 'docked')) N.save.write(game);
  });

  N.give = give; // the trade screen stores what you buy the same way
  // Station guns and station destruction use these.
  N.combat = { breakAsteroid, damageEnemy, explode, spawnPickup, spawnUpgrade, barsOf, stationHitPlayer, hurtPlayer };

  // For testing from the browser console.
  N.debug = {
    get game() { return game; }, get state() { return state; }, get lastError() { return lastError; },
    step(dt) { if (state === 'playing') update(dt); N.input.endFrame(); }, // run the game faster than real time, for testing
  };

  requestAnimationFrame(frame);
})(window.NWH);
