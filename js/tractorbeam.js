// The ship's tractor beam (the user's design): an upgrade bought at stations, aimed like a missile.
// T switches the right mouse button over to the beam (T again, or X, switches back to missiles).
// Right-click something to lock on, right-click again to pull. It obeys physics (the user's rule): the beam pulls
// both ends together, and each moves by its weight. A canister or a small rock comes to you; a rock or ship about
// your size and you meet in the middle; something much bigger than you (a big rock, a capital ship, a leviathan)
// barely moves and you're the one drawn in. Canisters, pods and dropped goods come all the way aboard; anything
// else stops a little way off your hull, so you don't crash. A ship or monster can fight it with its engines.
// It burns Pulse while it's on. Ships take being grabbed as an attack. Stations: never.
// Tuning: `tractorBeam` in settings.js.
(function (N) {
  const S = () => window.SETTINGS.tractorBeam;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const alive = (o) => !!o && !o.dead && !o.gone && (o.life === undefined || o.life > 0);
  const fitted = (s) => !!s.tractorBeam;
  N.hasTractorBeam = fitted;

  // What it can hold, and whether it's reeled aboard or held off the nose.
  const isLoose = (o, g) => g.pickups.includes(o) || g.pods.includes(o);
  const tooBig = (o) => !!o.turret; // stations
  const LISTS = ['pickups', 'pods', 'asteroids', 'enemies', 'monsters'];
  const inSpace = (o, g) => LISTS.some((k) => g[k].includes(o)); // picked up, broken or forgotten: it's gone
  const grabbable = (o, g) => alive(o) && !(o.egg > 0) && !tooBig(o) && inSpace(o, g);
  // Weight goes with size (area): twice as wide, four times as heavy. Your ship is weighed the same way.
  // Cargo (canisters, pods, dropped goods) is light whatever its size on screen: it comes to you.
  const mass = (o, g) => g && isLoose(o, g) ? 0.05 : Math.max(0.2, ((o.r || 10) / 12) ** 2);

  // What's under the mouse pointer: anything with a body, big things excepted (they're named, so you know why).
  function thingUnder(g) {
    const s = g.ship, wx = s.x + N.input.mouseX() - N.view.w / 2, wy = s.y + N.input.mouseY() - N.view.h / 2;
    let best = null, bd = Infinity;
    const consider = (o) => {
      if (!alive(o) || o.egg > 0) return;
      const d = Math.hypot(o.x - wx, o.y - wy);
      if (d < (o.r || 10) + 25 && d < bd) { bd = d; best = o; }
    };
    for (const list of [g.pickups, g.pods, g.asteroids, g.enemies, g.monsters, g.stations]) for (const o of list) consider(o);
    return best;
  }

  // T: the right mouse button works the tractor beam (or goes back to missiles).
  N.toggleBeamMode = function (g) {
    const s = g.ship;
    if (!fitted(s)) { g.say('NO TRACTOR BEAM FITTED (SOME STATIONS SELL THEM)', N.COLORS.dim); return; }
    g.beamMode = !g.beamMode;
    if (!g.beamMode) release(g, true);
    else g.beamRingT = g.time; // its reach shows for a moment, then fades
    g.say(g.beamMode ? 'RIGHT MOUSE BUTTON: TRACTOR BEAM' : 'RIGHT MOUSE BUTTON: MISSILES', g.beamMode ? S().color : N.COLORS.amber);
  };
  N.beamModeOff = (g) => { if (g.beamMode) { g.beamMode = false; release(g, true); } };

  function release(g, quiet) {
    if (g.beamOn && !quiet) g.say('TRACTOR BEAM RELEASED', N.COLORS.dim);
    g.beamOn = false;
    g.beamLock = null;
  }

  // Right mouse button in beam mode: lock on to what's under the pointer, or switch the beam on (or off).
  N.beamClick = function (g) {
    const hit = thingUnder(g);
    if (hit && hit !== g.beamLock) {
      if (tooBig(hit)) { g.say(`THE ${(hit.name || 'STATION').toUpperCase()} BLOCKS TRACTOR BEAMS`, N.COLORS.dim); return; }
      g.beamOn = false;
      g.beamLock = hit;
      g.floaters.push({ x: hit.x, y: hit.y - (hit.r || 10) - 18, text: 'TRACTOR LOCK', color: S().color, life: 1.2 });
      N.audio.empty();
      return;
    }
    if (g.beamOn) { release(g); return; }
    if (grabbable(g.beamLock, g)) {
      if (dist(g.ship, g.beamLock) > S().range) { g.say('OUT OF TRACTOR RANGE', N.COLORS.dim); g.beamRingT = g.time; return; }
      if (g.ship.pulse < 1) { g.say('NOT ENOUGH PULSE FOR THE TRACTOR BEAM', N.COLORS.red); N.audio.empty(); return; }
      g.beamOn = true;
      N.audio.tractor();
      const o = g.beamLock;
      if (o.faction && !o.wingman && !N.hostileToPlayer(o)) N.onShipAttacked(g, o, 'player'); // being grabbed is an attack
      return;
    }
    g.say('RIGHT-CLICK SOMETHING TO LOCK THE TRACTOR BEAM ON IT', N.COLORS.dim);
  };

  N.updateBeam = function (g, dt) {
    const s = g.ship, T = S();
    if (g.beamLock && !grabbable(g.beamLock, g)) { g.beamOn = false; g.beamLock = null; }
    if (!fitted(s) || !g.alive) { g.beamOn = false; g.beamLock = null; g.beamMode = false; return; }
    if (!g.beamOn) return;
    const o = g.beamLock, d = dist(s, o);
    if (d > T.range * 1.15) { g.say('TRACTOR BEAM LOST ITS GRIP: OUT OF RANGE', N.COLORS.amber); release(g, true); return; }
    const mo = mass(o, g), ms = mass(s), mu = (mo * ms) / (mo + ms); // (mu: how the pair responds to one pull)
    const cost = T.pulsePerSecond * dt; // a bit hungrier than holding down the Pulse Blaster's trigger
    if (s.pulse < cost) { g.say('TRACTOR BEAM: OUT OF PULSE', N.COLORS.red); release(g, true); return; }
    s.pulse -= cost;
    // Work out how their closing speed should change: matched up (so nothing swings into an orbit), then drawn
    // together, easing off near the end so nothing overshoots. Loose goods come aboard; anything else stops short.
    const loose = isLoose(o, g), hold = loose ? 0 : s.r + (o.r || 10) + T.holdGap;
    const ux = (s.x - o.x) / Math.max(d, 1), uy = (s.y - o.y) / Math.max(d, 1);
    const grip = T.grip / Math.max(0.3, mu), top = T.reelSpeed / Math.sqrt(Math.max(0.3, mu));
    const reel = Math.max(-top, Math.min(top, (d - hold) * grip * 0.3));
    const k = Math.min(1, grip * dt);
    const dvx = (ux * reel - ((o.vx || 0) - s.vx)) * k, dvy = (uy * reel - ((o.vy || 0) - s.vy)) * k;
    // Equal and opposite: each end takes its share by weight (the lighter one moves more).
    const shareO = ms / (mo + ms), shareS = mo / (mo + ms);
    o.vx = (o.vx || 0) + dvx * shareO; o.vy = (o.vy || 0) + dvy * shareO;
    s.vx -= dvx * shareS; s.vy -= dvy * shareS;
    if (loose && o.noPickup) o.noPickup = 0;
  };

  // ---------------- buying one ----------------
  N.beamPrice = (st) => Math.round(S().price * (st.prices.upgrade || 1) / 50) * 50;
  N.buyTractorBeam = function (g) {
    const s = g.ship, st = g.docked;
    if (!st.tractorBeam) { g.tradeMsg = 'This station has no tractor beam for sale.'; return; }
    if (s.tractorBeam) { g.tradeMsg = 'Your ship already has a tractor beam.'; return; }
    const p = N.beamPrice(st);
    if (N.hardpointsAll(s) - (s.weapons.length - 1) < 1) { // it needs a hard point of its own (no automatic swapping)
      g.tradeMsg = N.hardpointsAll(s) ? 'A tractor beam needs a free hard point. Take a weapon off first (cargo screen, J), or sell one.'
        : "Your ship has no hard points for a tractor beam (you need at least 100 tons of hold).";
      return;
    }
    if (s.credits < p) { g.tradeMsg = `A tractor beam costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; return; }
    s.credits -= p;
    s.tractorBeam = true;
    st.tractorBeam = false;
    g.tradeMsg = 'Tractor beam fitted on a hard point. In flight, T puts it on the right mouse button: click to lock on, click again to pull.';
    N.audio.upgradeChime();
  };
})(window.NWH);
