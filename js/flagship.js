// Your own capital ship. Three secret ways to get one, all only in Unstable or Terrifying space:
//   boarding: beat an enemy capital ship down to its last scraps of hull, kill its escorts, come alongside slowly, Y;
//   a derelict: a dead capital ship drifting in impossible space wakes up if you bring the rare earths it needs;
//   the shipyard: very rarely a station sells one, for a fortune and your ship.
// It takes two to crew: one flies (keyboard and mouse) and fires the forward guns; the other works the two side
// turrets with an Xbox controller (left stick aims, right trigger fires). No controller, no turret fire.
// Once you've owned one, a new game in Unstable or Terrifying space can start in one (the title screen offers it).
(function (N) {
  const S = () => window.SETTINGS;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const CLASS = ['Dreadnought', 'Battleship', 'Cruiser', 'Monitor', 'Bastion', 'Leviathan-Killer'];
  const SYL = ['vor', 'kel', 'thra', 'mor', 'dax', 'ul', 'zen', 'grav', 'oth', 'ka', 'ren', 'sul'];

  N.capitalAllowed = () => N.stability.index >= S().flagship.fromStability; // Unstable or Terrifying

  // ---------------- the ship ----------------
  // Turn a design (shape, name, size) into a capital ship design you can fly.
  N.makeCapitalDesign = function (rng, from) {
    const F = S().flagship;
    let r = from && from.r ? from.r : rng.range(58, 70), shape, details, name;
    if (from && from.shape) { shape = from.shape; details = from.details || []; name = from.name; }
    else {
      const hull = N.makeHull(rng, r);
      shape = hull.pts; details = hull.details;
      let w = ''; for (let i = 0; i < 2; i++) w += SYL[rng.int(0, SYL.length - 1)];
      name = `${w.charAt(0).toUpperCase() + w.slice(1)} ${CLASS[rng.int(0, CLASS.length - 1)]}`;
    }
    const d = {
      name, r, shape, details, capital: true,
      turnMul: F.turn, thrustMul: F.thrust, speedMul: F.topSpeed, fuelMul: F.fuelUse, cargoMul: F.hold,
      crew: F.crewEats, // rations and water go this many times faster
      cap: { hull: F.hull / 100, fuel: F.tanks, food: F.tanks, water: F.tanks, pulse: F.pulseCells },
      traits: 'capital ship: two to crew',
    };
    return d;
  };

  // Climb aboard: your ship becomes the capital ship. What can't come along stays behind.
  function becomeCapital(g, design, hullShare, how) {
    const s = g.ship, old = s.design;
    if (old.tailGun) g.stats.crew = 2; // the tail gunner comes aboard too (and older saves didn't record it)
    if (s.tow && s.tow.length) { for (const t of s.tow) g.loose.push(t); s.tow = []; } // no line takes a ship that size
    N.makeWreck(g, s.x, s.y, s.vx, s.vy, old.shape, '#8a94a6'); // your old ship, left drifting
    s.design = design;
    s.r = design.r * 0.85;
    for (const k in s.up) s.up[k] = 0;
    s.refit = null; s.twinPulse = false; s.tractorBeam = false; s.weaponMount = false; s.generator = false; s.repairDroid = false; s.nanites = false; s.refinery = null;
    for (const k in s.broken) s.broken[k] = false;
    s.hull = N.maxOf(s, 'hull') * hullShare;
    s.guns = null;
    N.unlockCapital();
    g.stats.capital = how;
    g.say(`THE ${design.name.toUpperCase()} IS YOURS.`, N.COLORS.gold);
    g.banner = { text: `THE ${design.name.toUpperCase()} IS YOURS`, color: N.COLORS.gold, age: 0 };
    N.audio.upgradeChime();
    N.save.write(g);
  }

  N.becomeCapital = becomeCapital;

  // ---------------- the unlock ----------------
  const UNLOCK = 'drift-warp-capital', START = 'drift-warp-start-capital';
  N.unlockCapital = () => { try { localStorage.setItem(UNLOCK, '1'); } catch (e) { /* ignore */ } };
  N.capitalUnlocked = () => { try { return localStorage.getItem(UNLOCK) === '1'; } catch (e) { return false; } };
  N.startCapital = {
    get on() { try { return localStorage.getItem(START) === '1'; } catch (e) { return false; } },
    toggle() { try { localStorage.setItem(START, this.on ? '0' : '1'); } catch (e) { /* ignore */ } },
    get offered() { return N.capitalUnlocked() && N.capitalAllowed(); },
  };
  // A brand-new game: start in a capital ship, if you've earned it and chose it.
  N.maybeStartCapital = function (g) {
    if (!N.startCapital.offered || !N.startCapital.on) return;
    const s = g.ship;
    s.design = N.makeCapitalDesign(g.rng);
    s.r = s.design.r * 0.85;
    s.hull = N.maxOf(s, 'hull'); s.fuel = N.maxOf(s, 'fuel'); s.food = N.maxOf(s, 'food'); s.water = N.maxOf(s, 'water');
    s.pulse = N.maxOf(s, 'pulse');
  };

  // ---------------- the gunner (an Xbox controller) ----------------
  let padWas = false;
  function readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }
  N.gunnerPad = readPad;

  function guns(s) {
    if (!s.guns) {
      const r = s.design.r;
      s.guns = s.design.capital
        ? [{ lx: -r * 0.05, ly: -r * 0.42, side: -1, aim: s.angle - Math.PI / 2, cool: 0 },  // port (left)
           { lx: -r * 0.05, ly: r * 0.42, side: 1, aim: s.angle + Math.PI / 2, cool: 0 }]  // starboard (right)
        : [{ lx: -r * 0.55, ly: 0, side: 0, aim: s.angle + Math.PI, cool: 0 }];            // a small ship's tail gun
    }
    return s.guns;
  }
  N.hasTurrets = (s) => !!(s.design.capital || s.design.tailGun);
  // The autocannon is a two-player secret: a tail gun means two players; a capital ship only if the run began with two.
  N.autoCannonAllowed = (g) => !!(g.ship.design.tailGun || (g.ship.design.capital && g.stats.crew === 2));

  // ---------------- two players on an ordinary ship ----------------
  const CREW = 'drift-warp-crew';
  N.crew = {
    get two() { try { return localStorage.getItem(CREW) === '2'; } catch (e) { return false; } },
    toggle() { try { localStorage.setItem(CREW, this.two ? '1' : '2'); } catch (e) { /* ignore */ } },
  };
  // HARDCORE (the user's design): one ship, no free ships, no continues, double points. Chosen on the title screen;
  // it only takes effect when a new game starts (g.stats.hardcore), so a run can't switch it on or off part way.
  const HARD = 'drift-warp-hardcore';
  N.hardcore = {
    get on() { try { return localStorage.getItem(HARD) === '1'; } catch (e) { return false; } },
    toggle() { try { localStorage.setItem(HARD, this.on ? '0' : '1'); } catch (e) { /* ignore */ } },
  };
  // The title screen's options, top to bottom (the capital ship start only once you've earned it).
  N.titleMenu = { row: 0 };
  N.titleRows = () => ['space', 'mode', ...(N.startCapital.offered ? ['ship'] : []), 'crew', 'names'];
  // On the title screen: A on the controller brings the gunner aboard; C adds or removes the second player.
  let titleA = false;
  N.titleCrewInput = function (inp) {
    const pad = readPad(), a = !!(pad && pad.buttons[0] && pad.buttons[0].pressed);
    if ((a && !titleA && !N.crew.two) || inp.pressed('KeyC')) N.crew.toggle();
    titleA = a;
  };
  // A brand-new ordinary ship with two aboard gets a tail gun (a capital ship has its own turrets).
  N.maybeTailGun = function (g) {
    const s = g.ship, T = S().twoPlayer;
    if (N.crew.two) g.stats.crew = 2; // this run was started with two players (a capital ship too)
    if (!N.crew.two || s.design.capital) return;
    s.design.tailGun = true;
    s.design.crew = T.crewEats;
    s.design.traits = (s.design.traits === 'nothing special' ? '' : s.design.traits + ', ') + 'tail gunner';
    s.guns = null;
  };
  N.capitalGuns = guns;
  const gunPos = (s, gn) => {
    const c = Math.cos(s.angle), sn = Math.sin(s.angle);
    return { x: s.x + c * gn.lx - sn * gn.ly, y: s.y + sn * gn.lx + c * gn.ly };
  };
  N.capitalGunPos = gunPos;

  // Does this turret's arc take in that direction? A capital ship's turrets each cover their own side
  // (a little past the nose and tail); a small ship's tail gun covers the back half.
  function covers(s, gn, angle) {
    const F = S().flagship, T2 = S().twoPlayer;
    const rel = Math.atan2(Math.sin(angle - s.angle), Math.cos(angle - s.angle)); // -PI..PI, negative = left
    return gn.side === 0 ? Math.abs(rel) >= Math.PI - T2.rearArc
      : gn.side < 0 ? rel <= F.arcOverlap && rel >= -Math.PI - 0.01 : rel >= -F.arcOverlap;
  }

  // The turret's own cannon, fired once (it drinks from the pilot's pulse cells).
  function fireCannon(g, gn, angle) {
    const s = g.ship, F = S().flagship, T2 = S().twoPlayer, small = !s.design.capital, pulse = s.weapons[0];
    if (!pulse) return false;
    const cost = S().pulse.perShot * (small ? T2.turretPulse : F.turretPulse);
    if (s.pulse < cost) return false;
    s.pulse -= cost;
    gn.cool = small ? T2.turretCooldown : F.turretCooldown;
    const p = gunPos(s, gn);
    N.fireWeapon(g, { ...pulse, angles: [0], damage: small ? T2.turretDamage : F.turretDamage, speed: F.turretSpeed, life: 1.4 },
      { x: p.x, y: p.y, vx: s.vx, vy: s.vy, angle, r: 8, name: s.design.name }, 'player');
    N.audio.shoot('bolt', true);
    return true;
  }

  // ---------------- the autocannon ----------------
  // An automated turret fires at whatever's closest in its arc: rocks, shapes, monsters, hostile ships. It picks
  // nothing clever and saves nothing. Now and then, picking a new target, it picks a friendly ship by mistake.
  const autoCount = (s) => Math.min(s.design.autoGuns || 0, guns(s).length);
  N.autoTurrets = autoCount;
  // How battered it is: 0 = as new, 1 = a wreck that still shoots. Its aim and its judgement go with it.
  const wear = (s) => s.design.autoWear || 0;
  N.autoWear = wear;
  const autoSpread = (s) => S().autocannon.spread + wear(s) * S().autocannon.wornSpread;
  const autoOops = (s) => S().autocannon.oopsChance + wear(s) * S().autocannon.wornOops;

  // G in flight: switch it off (and on again). The gunner on the controller can still fire by hand.
  N.toggleAutocannon = function (g) {
    const s = g.ship;
    if (!autoCount(s)) return;
    s.design.autoOff = !s.design.autoOff;
    g.say(s.design.autoOff ? 'AUTOCANNON OFF' : 'AUTOCANNON ON', s.design.autoOff ? N.COLORS.dim : N.COLORS.amber);
  };

  // Every hit the hull takes might knock it about a bit more. It never stops working; it just gets worse.
  N.wearAutocannon = function (g) {
    const s = g.ship, A = S().autocannon;
    if (!autoCount(s) || !g.rng.chance(A.wearChance)) return;
    const before = wear(s);
    s.design.autoWear = Math.min(1, before + g.rng.range(A.wearPerHit[0], A.wearPerHit[1]));
    const pct = Math.round(s.design.autoWear * 100);
    if (Math.floor(pct / 25) > Math.floor(before * 4) || before === 0) {
      g.say(`THE AUTOCANNON TOOK A HIT (${pct}% DAMAGED). A STATION CAN REPAIR IT.`, N.COLORS.amber);
    }
  };
  function autoTurret(g, gn, dt) {
    const s = g.ship, A = S().autocannon, p = gunPos(s, gn);
    const inReach = (o) => o && !o.dead && !o.gone && Math.hypot(o.x - p.x, o.y - p.y) < A.range + (o.r || 0) &&
      covers(s, gn, Math.atan2(o.y - p.y, o.x - p.x));
    gn.autoT = (gn.autoT || 0) - dt;
    if (!inReach(gn.target) || gn.autoT <= 0) {
      const had = gn.target;
      let best = null, bd = Infinity;
      const consider = (o) => { if (!inReach(o)) return; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } };
      for (const a of g.asteroids) consider(a);
      for (const m of g.monsters) if (!m.hidden && !(m.egg > 0) && !m.pet) consider(m); // not the monster guarding you
      for (const e of g.enemies) if (!e.wingman && N.hostileToPlayer(e)) consider(e);
      gn.autoT = A.retargetSeconds;
      // The oops: on a fresh pick, a small chance it locks onto a friendly ship in reach instead (and stays on it a while).
      if (best !== had && g.rng.chance(autoOops(s))) {
        const friends = [...g.enemies.filter((e) => !e.dead && !e.parked && !N.hostileToPlayer(e) && inReach(e)),
          ...g.monsters.filter((o) => o.pet && !o.dead && inReach(o))]; // ...or the monster that's adopted you
        if (friends.length) {
          best = friends[g.rng.int(0, friends.length - 1)];
          gn.autoT = A.oopsSeconds;
          g.say(`AUTOCANNON: OOPS. IT OPENED FIRE ON THE ${best.name.toUpperCase()}`, N.COLORS.amber);
        }
      }
      gn.target = best;
    }
    const t = gn.target;
    if (!t) return;
    // Lead the target a little, with a little wobble: it's a machine, not a marksman.
    const d = Math.hypot(t.x - p.x, t.y - p.y), lead = d / S().flagship.turretSpeed;
    const aim = Math.atan2(t.y + (t.vy || 0) * lead - p.y, t.x + (t.vx || 0) * lead - p.x) + g.rng.range(-autoSpread(s), autoSpread(s));
    if (!covers(s, gn, aim)) return;
    gn.aim = aim;
    if (gn.cool <= 0) fireCannon(g, gn, aim);
  }

  function updateGunner(g, dt) {
    const s = g.ship, pad = readPad(), A = S().autocannon;
    if (!!pad !== padWas) {
      padWas = !!pad;
      g.say(pad ? 'GUNNER ON STATION' : 'THE GUNNER HAS LEFT THE TURRETS', pad ? N.COLORS.green : N.COLORS.amber);
    }
    g.gunnerAim = null;
    const nAuto = autoCount(s), list = guns(s);
    for (const gn of list) gn.cool -= dt;
    // A gunner who touches the stick or the trigger takes the turrets over for a few seconds;
    // otherwise any automated turret looks after itself.
    let manual = false, aim = 0, firing = false;
    if (pad) {
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, mag = Math.hypot(ax, ay);
      if (mag > 0.35) g.gunnerAimAngle = Math.atan2(ay, ax);
      if (g.gunnerAimAngle === undefined) g.gunnerAimAngle = s.angle;
      const trig = pad.buttons[7] ? pad.buttons[7].value : 0;
      firing = trig > 0.3 || (pad.buttons[0] && pad.buttons[0].pressed);
      // Y: the gunner can switch the autocannon off and on too (same as G at the keyboard).
      const y = !!(pad.buttons[3] && pad.buttons[3].pressed);
      if (y && !g.gunYHeld) N.toggleAutocannon(g);
      g.gunYHeld = y;
      if (mag > 0.35 || firing) g.gunnerHandsOn = A.takeOverSeconds;
      g.gunnerHandsOn = (g.gunnerHandsOn || 0) - dt;
      manual = !nAuto || s.design.autoOff || g.gunnerHandsOn > 0;
      aim = g.gunnerAimAngle;
      if (manual) g.gunnerAim = aim;
    }
    g.turretsAuto = !manual && nAuto > 0 && !s.design.autoOff;
    if (!manual) {
      if (s.design.autoOff) return; // switched off (G)
      list.forEach((gn, i) => { if (i < nAuto) autoTurret(g, gn, dt); });
      return;
    }
    // The gunner's own weapon choice: LB / RB (or the D-pad) step through the ship's rack.
    // Slot 0 is the turrets' own cannon; the rest are the ship's found weapons, shared with the pilot.
    const btn = (k) => !!(pad.buttons[k] && pad.buttons[k].pressed);
    const next = btn(5) || btn(15), prev = btn(4) || btn(14);
    const slots = gunnerSlots(s);
    if (s.gunSlot === undefined || s.gunSlot >= slots.length) s.gunSlot = 0;
    if ((next || prev) && !g.gunSwitchHeld) {
      s.gunSlot = (s.gunSlot + (next ? 1 : -1) + slots.length) % slots.length;
      const w = slots[s.gunSlot];
      g.say(`GUNNER: ${w ? w.name.toUpperCase() : 'TURRET CANNON'}`, w && w.look ? w.look.color : '#66e0ff');
    }
    g.gunSwitchHeld = next || prev;
    const w = slots[s.gunSlot]; // null = the turret cannon
    for (const gn of list) {
      const ok = covers(s, gn, aim);
      if (ok) gn.aim = aim;
      if (!firing || !ok || gn.cool > 0) continue;
      const p = gunPos(s, gn), from = { x: p.x, y: p.y, vx: s.vx, vy: s.vy, angle: aim, r: 8, name: s.design.name };
      if (!w) { fireCannon(g, gn, aim); continue; }
      // A found weapon: its own rate of fire, and it spends the same pulse or rounds the pilot would.
      if (w.energy) { if (s.pulse < w.pulseCost) continue; s.pulse -= w.pulseCost; }
      else {
        if (w.rounds <= 0) { // empty: reload from the hold if there's ammo
          const load = N.reloadFromHold(s, w);
          if (load >= 1) { g.say(`GUNNER RELOADED THE ${w.name.toUpperCase()} (${load} ROUNDS)`); }
          else { gn.cool = 0.5; continue; }
        }
        w.rounds -= 1;
      }
      gn.cool = w.cooldown;
      N.fireWeapon(g, w, from, 'player');
      N.audio.shootWeapon(w, true);
    }
  }

  // What the gunner can choose from: the turret cannon, then every found weapon aboard.
  function gunnerSlots(s) { return [null, ...s.weapons.filter((w) => !w.starter)]; }
  N.gunnerSlots = gunnerSlots;

  // ---------------- each frame ----------------
  N.updateFlagship = function (g, dt) {
    const s = g.ship, F = S().flagship;
    g.boardOffer = null; g.hulkOffer = null;
    if (s.design.tailGun && !s.design.capital) updateGunner(g, dt); // two players on an ordinary ship
    if (s.design.capital) {
      updateGunner(g, dt);
      // The crew patches the hull while there's cerium in the hold to do it with.
      if (s.hull < N.maxOf(s, 'hull') && (s.hold.Ce || 0) > 0) {
        const fix = Math.min(F.repairPerSecond * dt, N.maxOf(s, 'hull') - s.hull);
        s.hull += fix;
        s.hold.Ce = Math.max(0, s.hold.Ce - fix / F.hullPerCerium);
        if (!g.flags.crewRepair) { g.flags.crewRepair = true; g.say('THE CREW IS PATCHING THE HULL (USING CERIUM FROM THE HOLD)', N.COLORS.dim); }
      }
      return;
    }
    if (!N.capitalAllowed() || !g.alive) return;
    // Boarding: a crippled capital ship whose escorts are gone, alongside you, both nearly still.
    for (const e of g.enemies) {
      if (e.dead || !e.capital || e.hp > e.maxHp * F.boardAt) continue;
      if (g.enemies.some((o) => !o.dead && o.escortOf === e)) continue;
      if (dist(e, s) > e.r + s.r + F.boardRange) continue;
      if (Math.hypot(s.vx - e.vx, s.vy - e.vy) > F.boardSpeed) continue;
      g.boardOffer = e;
      break;
    }
    // A derelict: alongside it, slowly.
    for (const h of g.hulks || []) {
      if (dist(h, s) < h.r + s.r + F.boardRange && Math.hypot(s.vx - h.vx, s.vy - h.vy) < F.boardSpeed) { g.hulkOffer = h; break; }
    }
  };

  // Y on a boarding offer.
  N.board = function (g) {
    const e = g.boardOffer;
    if (!e) return;
    e.dead = true;
    g.enemies = g.enemies.filter((o) => o !== e);
    e.faction.rep = Math.min(e.faction.rep, -100); // you stole their flagship: they'll never forgive it
    e.faction.foughtYou = true;
    const s = g.ship;
    s.x = e.x; s.y = e.y; s.vx = e.vx; s.vy = e.vy; s.angle = e.angle;
    becomeCapital(g, N.makeCapitalDesign(g.rng, e), Math.max(0.08, e.hp / e.maxHp), 'boarded');
    g.say(`YOU HAVE BOARDED AND TAKEN THE ${e.name.toUpperCase()}. THE ${e.faction.name.toUpperCase()} WILL NEVER FORGIVE THIS.`, N.COLORS.red);
  };

  // ---------------- derelicts ----------------
  const NEEDS = [['Tb', 15, 30], ['Dy', 30, 60], ['Nd', 50, 90]];
  N.makeHulk = function (g, x, y, vx, vy) {
    const rng = g.rng, d = N.makeCapitalDesign(rng);
    const nd = NEEDS[rng.int(0, NEEDS.length - 1)];
    return { x, y, vx, vy, angle: rng.range(0, 6.3), spin: rng.range(-0.04, 0.04), r: d.r, shape: d.shape, details: d.details,
      name: d.name, design: d, needs: { kind: nd[0], n: rng.int(nd[1], nd[2]) }, seen: false };
  };
  N.updateHulks = function (g, dt) {
    for (const h of g.hulks || []) {
      h.x += h.vx * dt; h.y += h.vy * dt; h.angle += h.spin * dt;
      if (!h.seen && Math.abs(h.x - g.ship.x) < N.view.w / 2 + h.r && Math.abs(h.y - g.ship.y) < N.view.h / 2 + h.r) {
        h.seen = true;
        g.say(`SENSORS: A DEAD CAPITAL SHIP, THE ${h.name.toUpperCase()}. NO POWER, NO CREW.`, N.COLORS.dim);
      }
    }
  };
  // Y beside a derelict: wake her up, if you brought what she needs.
  N.restartHulk = function (g) {
    const h = g.hulkOffer, s = g.ship;
    if (!h) return;
    const k = h.needs.kind, have = Math.floor(s.hold[k] || 0), label = N.KIND[k].label;
    if (have < h.needs.n) { g.say(`HER REACTOR NEEDS ${h.needs.n} ${label} TO WAKE. YOU HAVE ${have}.`, N.COLORS.amber); return; }
    s.hold[k] -= h.needs.n;
    g.hulks = g.hulks.filter((o) => o !== h);
    s.x = h.x; s.y = h.y; s.vx = h.vx; s.vy = h.vy; s.angle = h.angle;
    becomeCapital(g, h.design, S().flagship.derelictHull, 'derelict');
    g.say(`THE REACTOR CATCHES. THE ${h.name.toUpperCase()} WAKES UP.`, N.COLORS.gold);
  };
})(window.NWH);
