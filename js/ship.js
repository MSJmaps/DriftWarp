// Your ship: a new random design every game, flying with momentum, the gun, the force field,
// the cargo hold and life support.
(function (N) {
  const KINDS = ['fuel', 'food', 'water', 'ammo', 'Ce', 'Nd', 'Dy', 'Tb'];
  const GAUGES = ['fuel', 'food', 'water']; // ammo isn't a gauge: it's rounds for found weapons
  const SYL = ['kel', 'vor', 'ash', 'lin', 'mar', 'tal', 'quin', 'sor', 'rhe', 'dav', 'nim', 'ost', 'ira', 'bel'];
  const CLASS = ['Drifter', 'Dart', 'Wanderer', 'Skiff', 'Runner', 'Lark', 'Kestrel', 'Comet', 'Nomad', 'Gull', 'Sparrow'];

  // Every new game gives you a different ship: its own shape, name and handling.
  N.makePlayerDesign = function (rng) {
    const r = rng.range(12, 14);
    const hull = N.makeHull(rng, r);
    let w = '';
    for (let i = 0; i < 2; i++) w += SYL[rng.int(0, SYL.length - 1)];
    const name = `${w.charAt(0).toUpperCase() + w.slice(1)} ${CLASS[rng.int(0, CLASS.length - 1)]}`;
    const d = {
      name, r,
      shape: hull.pts, details: hull.details,
      turnMul: rng.range(0.85, 1.15),
      thrustMul: rng.range(0.85, 1.15),
      fuelMul: rng.range(0.85, 1.15),   // below 1 = thrifty engines
      cargoMul: rng.range(0.7, 1.3),
      speedMul: 1,                                  // top speed (ships bought at stations can be faster)
      cap: { hull: 1, fuel: 1, food: 1, water: 1 }, // hull and tank sizes, times the settings' max
    };
    describe(d);
    return d;
  };

  function describe(d) {
    const traits = [], cap = d.cap || {};
    if (d.turnMul > 1.07) traits.push('nimble'); else if (d.turnMul < 0.93) traits.push('slow to turn');
    if (d.thrustMul > 1.07) traits.push('quick'); else if (d.thrustMul < 0.93) traits.push('sluggish');
    if (d.fuelMul < 0.93) traits.push('easy on fuel'); else if (d.fuelMul > 1.07) traits.push('thirsty engines');
    if (d.cargoMul > 1.12) traits.push('big hold'); else if (d.cargoMul < 0.88) traits.push('small hold');
    if (cap.hull > 1.05) traits.push('heavy hull');
    if (cap.fuel > 1.05) traits.push('long-range tanks');
    if (cap.food > 1.05) traits.push('big galley');
    if (cap.water > 1.05) traits.push('big water tanks');
    d.traits = traits.length ? traits.join(', ') : 'nothing special';
  }

  // The most this ship holds of hull, fuel, rations or water (ships bought at stations can hold more).
  N.maxOf = (s, k) => Math.round(window.SETTINGS[k].max * ((s.design.cap && s.design.cap[k]) || 1));

  // ---------------- ships for sale at stations ----------------
  // A ship that's better than yours at one to three things (and the same as yours at everything else),
  // a little bigger, with a new name and shape. Its price comes from how much better it is.
  const BETTER = {
    hull:    { range: [1.10, 1.25], cls: ['Bulwark', 'Warden', 'Ironclad'] },
    fuel:    { range: [1.10, 1.30], cls: ['Ranger', 'Voyager', 'Pathfinder'] },
    food:    { range: [1.10, 1.30], cls: ['Provisioner', 'Ark', 'Wayfarer'] },
    water:   { range: [1.10, 1.30], cls: ['Cistern', 'Rainmaker', 'Wellspring'] },
    cargo:   { range: [1.50, 2.00], cls: ['Hauler', 'Freighter', 'Barge'] },
    speed:   { range: [1.10, 1.20], cls: ['Racer', 'Streak', 'Hot Rod'] },
    turning: { range: [1.10, 1.20], cls: ['Swift', 'Swallow', 'Dancer'] },
    economy: { range: [0.85, 0.90], cls: ['Glider', 'Miser', 'Sipper'] },
  };

  N.makeShipForSale = function (rng) {
    const Y = window.SETTINGS.shipyard;
    const n = Number(N.weighted(rng, Y.howManyBetter));
    const keys = Object.keys(BETTER), picks = [];
    while (picks.length < n) { const k = keys[rng.int(0, keys.length - 1)]; if (!picks.includes(k)) picks.push(k); }
    const better = {};
    for (const k of picks) better[k] = rng.range(BETTER[k].range[0], BETTER[k].range[1]);
    // The biggest improvement names the ship and makes the sales pitch.
    const gain = (k) => Math.abs(better[k] - 1) * (k === 'cargo' ? 0.25 : 1);
    const main = picks.slice().sort((a, b) => gain(b) - gain(a))[0];
    let w = '';
    for (let i = 0; i < 2; i++) w += SYL[rng.int(0, SYL.length - 1)];
    const cls = BETTER[main].cls;
    const name = `${w.charAt(0).toUpperCase() + w.slice(1)} ${cls[rng.int(0, cls.length - 1)]}`;
    // Worth: credits for every 10% better (a bigger hold counts for less: it's a big jump).
    let worth = 0;
    for (const k of picks) worth += (Math.abs(better[k] - 1) / 0.1) * Y.perTenPercent * (Y.worth[k] || 1);
    return { name, better, main, worth, grow: rng.range(Y.grow[0], Y.grow[1]), seed: Math.floor(rng() * 1e9) };
  };

  // What the offer would make of YOUR ship: a copy of your design with the improvements, bigger, new shape.
  N.shipFromOffer = function (s, offer) {
    const d0 = s.design, b = offer.better, rng = N.makeRng(offer.seed);
    const r = Math.min(window.SETTINGS.shipyard.maxSize, d0.r * offer.grow);
    const hull = N.makeHull(rng, r);
    const cap = { hull: 1, fuel: 1, food: 1, water: 1, ...d0.cap };
    for (const k of ['hull', 'fuel', 'food', 'water']) if (b[k]) cap[k] *= b[k];
    const d = {
      ...d0, name: offer.name, r, shape: hull.pts, details: hull.details, cap,
      cargoMul: d0.cargoMul * (b.cargo || 1),
      thrustMul: d0.thrustMul * (b.speed || 1),
      speedMul: (d0.speedMul || 1) * (b.speed || 1),
      turnMul: d0.turnMul * (b.turning || 1),
      fuelMul: d0.fuelMul * (b.economy || 1),
    };
    describe(d);
    return d;
  };

  // One line per improvement, comparing with your ship: "Hold 155 -> 290 tons".
  N.offerLines = function (s, offer) {
    const d = N.shipFromOffer(s, offer), b = offer.better, S = window.SETTINGS, pct = (x) => Math.round(Math.abs(x - 1) * 100);
    const cargo = (dd) => Math.round(S.cargo.capacity * dd.cargoMul * N.upGain(s, 'cargo'));
    const out = [];
    if (b.hull) out.push(`hull ${N.maxOf(s, 'hull')} -> ${Math.round(S.hull.max * d.cap.hull)}`);
    if (b.fuel) out.push(`fuel tank ${N.maxOf(s, 'fuel')} -> ${Math.round(S.fuel.max * d.cap.fuel)}`);
    if (b.food) out.push(`rations ${N.maxOf(s, 'food')} -> ${Math.round(S.food.max * d.cap.food)}`);
    if (b.water) out.push(`water tank ${N.maxOf(s, 'water')} -> ${Math.round(S.water.max * d.cap.water)}`);
    if (b.cargo) out.push(`hold ${cargo(s.design)} -> ${Math.round(S.cargo.capacity * d.cargoMul)} tons`);
    if (b.speed) out.push(`${pct(b.speed)}% faster`);
    if (b.turning) out.push(`turns ${pct(b.turning)}% quicker`);
    if (b.economy) out.push(`burns ${pct(b.economy)}% less fuel`);
    return out;
  };

  // The station's sales pitch, from the ship's best point.
  N.offerPitch = function (s, offer) {
    const b = offer.better, pct = (x) => Math.round(Math.abs(x - 1) * 100), S = window.SETTINGS;
    switch (offer.main) {
      case 'cargo': return `She's old, but she'll carry ${b.cargo >= 1.93 ? 'twice' : b.cargo >= 1.7 ? 'nearly twice' : 'half again'} what yours does.`;
      case 'speed': return `A real hot rod: ${pct(b.speed)}% faster than yours.`;
      case 'hull': return `Built like a vault: ${Math.round(N.maxOf(s, 'hull') * b.hull)} hull.`;
      case 'fuel': return `Long-range tanks: she holds ${Math.round(N.maxOf(s, 'fuel') * b.fuel)} fuel.`;
      case 'food': return `A galley that could feed a fleet.`;
      case 'water': return `Water tanks the size of a small moon.`;
      case 'turning': return `Turns on a coin.`;
      default: return `Sips fuel: ${pct(b.economy)}% less than yours.`;
    }
  };

  N.holdCapacity = (s) => window.SETTINGS.cargo.capacity * s.design.cargoMul * N.upGain(s, 'cargo') *
    (s.design.tailGun && !s.design.capital ? 1 - window.SETTINGS.cargo.tailGunHold : 1) + // the gunner's turret takes some room
    (s.tow ? s.tow.length : 0) * window.SETTINGS.tether.hold; // each tether ship on the line adds its space
  N.holdUsed = (s) => KINDS.reduce((t, k) => t + (s.hold[k] || 0) * window.SETTINGS.cargo.tons[k], 0) +
    (s.stowed ? s.stowed.length : 0) * window.SETTINGS.weapons.tonsInHold; // weapons stowed in the hold
  // Hard points: one weapon mount per hardpointTons of the ship's own hold (tether ships don't count), besides the
  // Pulse Blaster.
  N.ownHold = (s) => window.SETTINGS.cargo.capacity * s.design.cargoMul * N.upGain(s, 'cargo') *
    (s.design.tailGun && !s.design.capital ? 1 - window.SETTINGS.cargo.tailGunHold : 1);
  // All the hard points the ship has, and how many of them are left for weapons (a tractor beam takes one).
  N.hardpointsAll = (s) => Math.floor(N.ownHold(s) / window.SETTINGS.weapons.hardpointTons + 1e-9) + (s.weaponMount ? 1 : 0); // (+1: a Weapon Mount)
  N.hardpoints = (s) => Math.max(0, N.hardpointsAll(s) - (s.tractorBeam ? 1 : 0));
  // Ammo is priced by damage (the user's design): one unit of AMMO from the hold buys `ammo.damagePerAmmo` damage,
  // so a heavy gun takes more ammo per round than a light one. "Damage" is everything one pull of the trigger does
  // (a spread gun's shots all count).
  const SHOTS = { single: 1, twin: 2, spread3: 3, spread5: 5 };
  N.ammoPerRound = (w) => { const A = window.SETTINGS.ammo; return Math.max(A.minPerRound, (w.damage || 1) * (SHOTS[w.pattern] || 1) / A.damagePerAmmo); };
  // Fill a gun from AMMO (the hold, unless another store is given), up to the magazine's size. Returns rounds loaded.
  N.loadRounds = function (s, w, ammo = s.hold.ammo || 0) {
    if (!w || w.energy || w.starter) return { rounds: 0, used: 0 };
    const per = N.ammoPerRound(w), room = Math.max(0, window.SETTINGS.ammo.maxPerWeapon - (w.rounds || 0));
    const rounds = Math.min(room, Math.floor(ammo / per + 1e-9));
    w.rounds = (w.rounds || 0) + rounds;
    return { rounds, used: rounds * per };
  };
  N.reloadFromHold = function (s, w) {
    const r = N.loadRounds(s, w);
    s.hold.ammo = Math.max(0, (s.hold.ammo || 0) - r.used);
    return r.rounds;
  };

  // A weapon's worth (and a station pays sellShare of it).
  N.weaponValue = (w) => w.starter ? 0 : Math.round((window.SETTINGS.weapons.value.base + window.SETTINGS.weapons.value.perPower * (w.power || 1)) / 25) * 25;
  // More weapons mounted than hard points (a destroyed Cargo Expansion, a smaller ship): the extras go to the hold.
  N.checkMounts = function (g) {
    const s = g.ship, max = 1 + N.hardpoints(s);
    if (s.weapons.length <= max) return;
    const off = s.weapons.splice(max);
    s.stowed = [...off, ...(s.stowed || [])];
    if (s.slot >= s.weapons.length) s.slot = 0;
    g.say(`NOT ENOUGH HARD POINTS: ${off.map((w) => 'THE ' + w.name.toUpperCase()).join(', ')} ${off.length > 1 ? 'GO' : 'GOES'} INTO THE HOLD`, N.COLORS.amber);
  };

  // Slot 1 is always the Pulse Blaster. (Also brings older saves up to date.)
  function fixWeapons(list) {
    const ws = (list && list.length ? list : []).map((w) => {
      if (w.name === 'Pulse Blaster') { w.energy = true; w.starter = true; }
      if (!w.energy && w.rounds === undefined) w.rounds = 30;
      if (!w.energy && !w.look) N.dressWeapon(w); // older saves: give it a power, look and sound
      return w;
    });
    if (!ws.length || !ws[0].starter) ws.unshift(N.starterWeapon());
    return ws;
  }

  N.newShip = function (saved, rng) {
    const S = window.SETTINGS;
    const v = saved && saved.ship;
    const design = v && v.design ? v.design : N.makePlayerDesign(rng);
    const ship = {
      x: 0, y: 0,
      vx: v ? v.vx : 0,
      vy: v ? v.vy : 0,
      angle: v ? v.angle : -Math.PI / 2, // pointing up
      hull: v ? v.hull : S.hull.start,
      fuel: v ? v.fuel : S.fuel.start,
      food: v ? v.food : S.food.start,
      water: v ? v.water : S.water.start,
      pulse: v && v.pulse !== undefined ? v.pulse : S.pulse.max,
      hold: { fuel: 0, food: 0, water: 0, ammo: 0, Ce: 0, Nd: 0, Dy: 0, Tb: 0, ...(v && v.hold) },
      credits: v && v.credits ? v.credits : 0,
      up: v && v.up ? v.up : { engines: 0, armor: 0, fuel: 0, rations: 0, water: 0, maneuvering: 0, cargo: 0 },
      broken: { main: false, reverse: false, left: false, right: false, ...(v && v.broken) }, // knocked-out thrusters
      strafe: 0,
      weapons: fixWeapons(v && v.weapons),
      slot: v && v.slot ? v.slot : 0,
      refit: v && v.refit ? v.refit : null,   // a Pulse Blaster refit bought at a station
      refitOn: v ? v.refitOn !== false : true,
      nanites: !!(v && v.nanites), refinery: (v && v.refinery) || null, // the two special modules (modules.js)
      twinPulse: !!(v && v.twinPulse),         // Twin Pulse: every Pulse Blaster shot fires twice (stations sell it)
      tractorBeam: !!(v && v.tractorBeam),     // a tractor beam (stations sell it; see tractorbeam.js)
      weaponMount: !!(v && v.weaponMount),     // a Weapon Mount: one extra hard point (stations sell it)
      generator: !!(v && v.generator),         // a Generator: Pulse refills twice as fast (stations sell it)
      repairDroid: !!(v && v.repairDroid),     // a Repair Droid: the hull's own repair goes twice as fast (stations sell it)
      missiles: { dart: 0, lancer: 0, hammer: 0, sunbreaker: 0, ...(v && v.missiles) }, // see missiles.js
      missileSel: v && v.missileSel ? v.missileSel : 'dart',
      echoT: -1, echoW: null,                  // Twin Pulse's second shot, on its way
      novas: v && v.novas ? v.novas : 0, novaT: 0, // Nova Fields carried, and how long the lit one has left
      drones: (v && v.drones) || {}, droneOut: [], droneCharge: (v && v.droneCharge) || [], // drones: in the bay, out flying, Gun Drones recharging
      novaLeft: v && v.novaLeft ? v.novaLeft : 0,  // a part-used one, switched off to save it
      design,
      tow: v && v.tow ? v.tow.slice(0, S.tether.max) : [], // tether ships on the line (see tether.js), never more than the limit
      r: design.r * 0.85,
      shield: false,
      shieldFlash: 0,
      cooldown: 0,
      invuln: v ? 1.5 : 0,
      thrusting: false,
      reversing: false,
      clickT: 0,
      tumble: 0, // spin left over from a rough warp
      lastDamage: '',
      stowed: fixWeapons(v && v.stowed).filter((w) => !w.starter), // weapons in the hold (not mounted)
    };
    // An older save with more weapons than hard points: the extras quietly go into the hold.
    const max = 1 + N.hardpoints(ship);
    if (ship.weapons.length > max) { ship.stowed.unshift(...ship.weapons.splice(max)); if (ship.slot >= ship.weapons.length) ship.slot = 0; }
    return ship;
  };

  N.updateShip = function (ship, dt, g) {
    const S = window.SETTINGS, inp = N.input, d = ship.design;
    // A full hold is heavier to push (the user's design): a bit more sluggish, a bit thirstier. More so with a bigger hold.
    const load = Math.min(1, N.holdUsed(ship) / Math.max(1, N.holdCapacity(ship)));
    const heavy = load * (S.cargo.loadSlow + S.cargo.loadSlowPerExpansion * ((ship.up && ship.up.cargo) || 0));
    ship.heavy = heavy;
    const turnMul = d.turnMul * N.upGain(ship, 'maneuvering') * (1 - heavy * 0.5), thrustMul = d.thrustMul * N.upGain(ship, 'engines') * (1 - heavy);
    const fuelMul = d.fuelMul * N.upCut(ship, 'fuel') * (1 + heavy), maxSpeed = S.ship.maxSpeed * (d.speedMul || 1) * N.upGain(ship, 'engines') * (1 - heavy);

    if (inp.mouseAim) {
      // Mouse aim: swing toward the pointer at the ship's own turning speed (so handling still matters).
      const dx = inp.mouseX() - N.view.w / 2, dy = inp.mouseY() - N.view.h / 2;
      if (dx * dx + dy * dy > 100) {
        const diff = Math.atan2(Math.sin(Math.atan2(dy, dx) - ship.angle), Math.cos(Math.atan2(dy, dx) - ship.angle));
        const step = S.ship.turnSpeed * turnMul * S.controls.mouseTurnRate * dt;
        ship.angle += Math.max(-step, Math.min(step, diff));
      }
    } else {
      if (inp.left()) ship.angle -= S.ship.turnSpeed * turnMul * dt;
      if (inp.right()) ship.angle += S.ship.turnSpeed * turnMul * dt;
    }
    ship.angle += ship.tumble * dt;
    ship.tumble *= Math.exp(-0.5 * dt);
    const c = Math.cos(ship.angle), s = Math.sin(ship.angle);

    // Engines. Nothing in space stops on its own: with no fuel you keep drifting.
    // Thrusters. The main (rear) engine is the only way to build real speed. The nose and side thrusters
    // are for braking and maneuvering: they stop pushing once you're moving maneuverMaxSpeed their way.
    ship.thrusting = ship.reversing = false;
    ship.strafe = 0;
    ship.clickT -= dt;
    const want = { main: inp.thrust(), reverse: inp.reverse(), left: inp.strafeLeft(), right: inp.strafeRight() };
    const T = S.ship, burnSide = S.fuel.reverseBurnPerSecond;
    const dirs = {
      main:    [c, s, T.thrust, Infinity, S.fuel.burnPerSecond],
      reverse: [-c, -s, T.reverseThrust, T.maneuverMaxSpeed, burnSide],
      left:    [s, -c, T.sideThrust, T.maneuverMaxSpeed, burnSide],
      right:   [-s, c, T.sideThrust, T.maneuverMaxSpeed, burnSide],
    };
    let dud = false;
    for (const k in want) {
      if (!want[k]) continue;
      if (ship.broken[k] || ship.fuel <= 0) { dud = true; continue; }
      const [dx, dy, power, cap, burn] = dirs[k];
      const towing = 1 + (ship.tow ? ship.tow.length : 0) * S.tether.fuelPerShip; // each tether ship: heavier to push
      ship.fuel = Math.max(0, ship.fuel - burn * fuelMul * towing * dt);
      if (k === 'main') ship.thrusting = true;
      else if (k === 'reverse') ship.reversing = true;
      else ship.strafe = k === 'left' ? -1 : 1;
      if (ship.vx * dx + ship.vy * dy >= cap) continue; // already going that way as fast as this thruster can push
      ship.vx += dx * power * thrustMul * dt;
      ship.vy += dy * power * thrustMul * dt;
    }
    if (dud && ship.clickT <= 0) { N.audio.empty(); ship.clickT = 0.5; }

    // Force field: F switches it on and off. It stops crashes and shots, and drinks fuel fast.
    if (inp.pressed('KeyF')) {
      if (ship.shield) {
        ship.shield = false;
        g.say('FORCE FIELD OFF');
      } else if (ship.fuel > 0) {
        ship.shield = true;
        g.say('FORCE FIELD ON', '#66e0ff');
      } else {
        g.say('NO FUEL FOR THE FORCE FIELD', N.COLORS.red);
        N.audio.empty();
      }
      N.audio.shieldToggle(ship.shield);
    }
    if (ship.shield) {
      ship.fuel = Math.max(0, ship.fuel - S.shield.fuelPerSecond * fuelMul * dt);
      if (ship.fuel <= 0) {
        ship.shield = false;
        g.say('FORCE FIELD FAILED: OUT OF FUEL', N.COLORS.red);
        N.audio.shieldToggle(false);
      }
    }
    ship.shieldFlash = Math.max(0, ship.shieldFlash - dt);
    N.audio.setShieldHum(ship.shield);

    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > maxSpeed) {
      ship.vx *= maxSpeed / sp;
      ship.vy *= maxSpeed / sp;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Weapons: number keys 1-9 pick one, Space fires it.
    for (let i = 0; i < 9; i++) {
      if (!(inp.pressed('Digit' + (i + 1)) || inp.pressed('Numpad' + (i + 1))) || !ship.weapons[i]) continue;
      if (ship.slot === i && i === 0 && ship.refit) { // 1 again: switch the refit on or off
        ship.refitOn = !ship.refitOn;
        g.say(`PULSE BLASTER: ${ship.refitOn ? N.REFITS[ship.refit].name.toUpperCase() + ' ON (' + N.REFITS[ship.refit].label.toUpperCase() + ')' : 'REFIT OFF (SINGLE SHOT)'}`);
        continue;
      }
      if (ship.slot === i) continue;
      ship.slot = i;
      const sw = ship.weapons[i];
      const how = sw.starter ? ', RECHARGES' : sw.energy ? `, ${sw.pulseCost} PULSE A SHOT` : `, ${sw.rounds} ROUNDS`;
      g.say(`WEAPON ${i + 1}: ${sw.name.toUpperCase()} (${Math.round(sw.damage)} DAMAGE${how})`, sw.look ? sw.look.color : N.COLORS.green);
    }
    ship.cooldown -= dt;
    if (ship.echoT >= 0) { // Twin Pulse: the second shot of the pair
      ship.echoT -= dt;
      if (ship.echoT < 0 && ship.echoW) { N.fireWeapon(g, ship.echoW, ship, 'player'); N.audio.shootWeapon(ship.weapons[0], false); ship.echoW = null; }
    }
    const w = ship.weapons[ship.slot];
    if (inp.fire() && ship.cooldown <= 0 && w) {
      ship.cooldown = w.cooldown;
      if (!w.energy && w.rounds <= 0) {
        // Empty: reload from the hold, or fall back to the Pulse Blaster.
        const load = N.reloadFromHold(ship, w);
        if (load >= 1) {
          g.say(`RELOADED THE ${w.name.toUpperCase()} FROM THE HOLD (${load} ROUNDS)`);
        } else {
          ship.slot = 0;
          g.say(`THE ${w.name.toUpperCase()} IS EMPTY. BACK TO THE PULSE BLASTER.`, N.COLORS.amber);
          N.audio.empty();
        }
      } else {
        // What one pull of the trigger costs, and what actually fires.
        const refit = w.starter && ship.refit && ship.refitOn ? N.REFITS[ship.refit] : null;
        const fired = refit ? { ...w, angles: refit.angles } : w;
        const twin = w.starter && ship.twinPulse ? S.twinPulse.costMul : 1; // Twin Pulse: two shots for a bit more energy
        const cost = w.starter ? S.pulse.perShot * (refit ? refit.angles.length : 1) * twin : w.pulseCost || S.pulse.perShot;
        if (w.energy ? ship.pulse >= cost : w.rounds > 0) {
          if (w.energy) ship.pulse -= cost;
          else w.rounds -= 1;
          N.fireWeapon(g, fired, ship, 'player');
          N.audio.shootWeapon(w, false);
          if (w.starter && ship.twinPulse) { ship.echoT = S.twinPulse.delay; ship.echoW = fired; } // and again, free
        } else if (ship.clickT <= 0) {
          N.audio.empty();
          ship.clickT = 0.5;
        }
      }
    }

    // Pulse cells recharge on their own: one bar (1/16) every few seconds.
    const pmax = N.maxOf(ship, 'pulse'); // a capital ship carries bigger cells, refilling just as fast (more per second)
    ship.pulse = Math.min(pmax, ship.pulse + (pmax / 16 / S.pulse.secondsPerBar) * (ship.generator ? S.generator.pulseMul : 1) * dt); // (a Generator: faster)
    // The hull slowly patches itself too (the user's design): at half that pace, and only up to half the hull.
    const hmax = N.maxOf(ship, 'hull'), hcap = hmax * S.hull.selfRepairUpTo;
    if (ship.hull > 0 && ship.hull < hcap) ship.hull = Math.min(hcap, ship.hull + (hmax / 16 / S.pulse.secondsPerBar) * S.hull.selfRepairSpeed *
      (ship.repairDroid ? S.repairDroid.repairMul : 1) * dt); // (a Repair Droid: faster, still only to half)

    // Life support: the crew eats and drinks whether you're doing anything or not.
    const crew = (d.crew || 1) * (N.stability.choice.eats || 1); // a capital ship's big crew eats and drinks more; so does rougher space
    ship.food = Math.max(0, ship.food - (S.food.usePerMinute / 60) * N.upCut(ship, 'rations') * crew * dt);
    ship.water = Math.max(0, ship.water - (S.water.usePerMinute / 60) * N.upCut(ship, 'water') * crew * dt);

    // The hold tops up a gauge that runs low (if that's switched on in settings).
    const below = S.cargo.autoRefillBelow;
    if (below > 0) {
      for (const k of GAUGES) {
        const max = N.maxOf(ship, k);
        if (ship[k] < max * below && ship.hold[k] >= 1) {
          const move = Math.min(ship.hold[k], max - ship[k]);
          ship[k] += move;
          ship.hold[k] -= move;
          g.say(`TOPPED UP ${N.KIND[k].label} FROM THE HOLD (+${Math.round(move)})`);
        }
      }
    }

    if (ship.food <= 0) {
      ship.hull -= S.hull.starvingDamagePerSecond * dt;
      ship.lastDamage = 'starvation';
    }
    if (ship.water <= 0) {
      ship.hull -= S.hull.thirstDamagePerSecond * dt;
      ship.lastDamage = 'thirst';
    }

    ship.invuln -= dt;
  };
})(window.NWH);
