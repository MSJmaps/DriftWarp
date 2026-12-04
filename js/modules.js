// DriftWarp - two special modules (the user's ideas, 2026-11-29). Each is one module, fitted once, that takes one
// of your upgrade slots and can be destroyed by a hit like any upgrade. Stations and traders sell them now and then.
//
//  Nanite Hull Repair: the nanites patch the hull all the time, even under fire, well past the hull's own repair
//  (which stops at half), but not all the way: a full repair still takes a station.
//                      A proper repair still takes a station.
//  Refinery:           tuned to one rare earth. When fuel runs low it refines that element from the hold into fuel,
//                      on its own. Rare earths are money, so a refinery burns your profits to keep you flying.
(function (N) {
  const S = () => window.SETTINGS.modules;
  const ELEMENTS = ['Ce', 'Nd', 'Dy', 'Tb'];
  const elName = (el) => N.KIND[el].label.charAt(0) + N.KIND[el].label.slice(1).toLowerCase();

  N.MODULES = {
    nanites:  { name: 'Nanite Hull Repair', short: 'NANO', key: 'KeyN', letter: 'N', color: '#9dffb0' },
    refinery: { name: 'Refinery',           short: 'REF',  key: 'KeyE', letter: 'E', color: '#ffaa33' },
  };
  N.moduleName = (s, k) => (k === 'refinery' && s.refinery ? `${elName(s.refinery)} Refinery` : N.MODULES[k].name);
  N.modulesFitted = (s) => Object.keys(N.MODULES).filter((k) => (k === 'refinery' ? !!s.refinery : !!s[k]));
  N.moduleCount = (s) => N.modulesFitted(s).length;

  // What a shop has: rolled once, when the station is built or a trader is first hailed.
  N.rollModules = function (rng, isShip) {
    const M = S(), w = isShip ? 'traderChance' : 'stationChance';
    const out = {};
    if (rng.chance(M.nanites[w])) out.nanites = true;
    if (rng.chance(M.refinery[w])) out.refinery = N.weighted(rng, M.refinery.weights);
    return out;
  };
  // A station's price differs like its upgrades do; a trader's little shop charges more.
  N.modulePrice = function (st, k) {
    const base = S()[k].price, mul = st.isShip ? window.SETTINGS.hail.shipMarkup : (st.prices && st.prices.upgrade) || 1;
    return Math.round(base * mul / 50) * 50;
  };
  N.moduleSellPrice = (st, k) => Math.round(N.modulePrice(st, k) * S().sellBack / 50) * 50;
  // Nanites aren't offered to a capital ship: its crew already repairs the hull.
  N.moduleOffered = (st, s, k) => !!(st.modules && st.modules[k]) && !(k === 'nanites' && s.design.capital);

  // At a shop: N or E buys it (or, selling at a station, sells yours back).
  N.tradeModule = function (g, k, selling) {
    const s = g.ship, st = g.docked, D = N.MODULES[k];
    const fitted = k === 'refinery' ? !!s.refinery : !!s[k];
    if (selling) {
      if (st.isShip) { g.tradeMsg = "A ship can't take modules out. You need a station for that."; return; }
      if (!fitted) { g.tradeMsg = `You have no ${D.name} to sell.`; return; }
      const p = N.moduleSellPrice(st, k), name = N.moduleName(s, k);
      if (k === 'refinery') s.refinery = null; else s[k] = false;
      s.credits += p;
      g.tradeMsg = `Sold your ${name} for ${p.toLocaleString()} credits.`;
      N.audio.pickup();
      return;
    }
    if (!N.moduleOffered(st, s, k)) { g.tradeMsg = k === 'nanites' && fitted ? 'You already have nanites fitted.' : `There's no ${D.name} for sale here.`; return; }
    const offer = st.modules[k], el = k === 'refinery' ? offer : null;
    if (fitted && (k !== 'refinery' || s.refinery === el)) { g.tradeMsg = `You already have ${k === 'refinery' ? `a ${elName(el)} Refinery` : 'nanites'} fitted.`; return; }
    if (!fitted && N.upTotal(s) >= window.SETTINGS.upgrades.max) { g.tradeMsg = `Your ship can't carry more than ${window.SETTINGS.upgrades.max} upgrades.`; return; }
    const p = N.modulePrice(st, k);
    if (s.credits < p) { g.tradeMsg = `It costs ${p.toLocaleString()} credits. You have ${Math.floor(s.credits).toLocaleString()}.`; N.missions.broke(g, p); return; }
    s.credits -= p;
    st.modules[k] = null;
    if (k === 'refinery') {
      const old = s.refinery;
      s.refinery = el;
      g.tradeMsg = `${elName(el)} Refinery fitted${old ? ` (in place of your ${elName(old)} one)` : ''}. When fuel runs low, it refines ${elName(el).toLowerCase()} from the hold.`;
    } else {
      s.nanites = true;
      s.naniteQuiet = 0;
      g.tradeMsg = `Nanites fitted. They patch the hull all the time, even under fire, up to ${Math.round(S().nanites.upTo * 100)}%.`;
    }
    N.audio.upgradeChime();
  };

  // A hit can destroy one (part of the upgrade-loss rule in main.js).
  N.loseModule = function (g, k) {
    const s = g.ship, name = N.moduleName(s, k);
    if (k === 'refinery') s.refinery = null; else s[k] = false;
    g.say(`UPGRADE DESTROYED: ${name.toUpperCase()}`, N.COLORS.red);
    g.floaters.push({ x: s.x, y: s.y - 30, text: `-${name.toUpperCase()}`, color: N.COLORS.red, life: 2.5 });
    N.audio.warn();
  };

  // Each frame in flight.
  N.updateModules = function (g, dt) {
    const s = g.ship, M = S();
    if (!g.alive || !s) return;
    // Nanites: any hull lost restarts the wait (none, unless quietSeconds is set above 0).
    if (s.nanites) {
      const NA = M.nanites, max = N.maxOf(s, 'hull'), cap = max * NA.upTo;
      if (s.naniteHull !== undefined && s.hull < s.naniteHull - 0.001) s.naniteQuiet = 0;
      else s.naniteQuiet = (s.naniteQuiet || 0) + dt;
      if (s.naniteQuiet >= NA.quietSeconds && s.hull < cap) {
        let add = Math.min(NA.perSecond * dt, cap - s.hull);
        if (NA.ceriumPerHull > 0) { // optional: they eat cerium from the hold
          const have = s.hold.Ce || 0;
          add = Math.min(add, have / NA.ceriumPerHull);
          s.hold.Ce = have - add * NA.ceriumPerHull;
        }
        if (add > 0) s.hull += add;
      }
      s.naniteHull = s.hull;
    }
    // Refinery: when fuel drops low, turn one unit of its element into fuel every so often.
    if (s.refinery) {
      const R = M.refinery, el = s.refinery, max = N.maxOf(s, 'fuel'), per = R.fuelPer[el];
      s.refineT = Math.max(0, (s.refineT || 0) - dt);
      if (s.fuel < max * R.startBelow) {
        if ((s.hold[el] || 0) >= 1) {
          if (s.refineT <= 0) {
            s.hold[el] -= 1;
            s.fuel = Math.min(max, s.fuel + per);
            s.refineT = R.seconds;
            if (!s.refining) g.say(`REFINERY: TURNING ${N.KIND[el].label} INTO FUEL`, N.KIND.fuel.color);
            s.refining = true;
            s.refineDry = false;
          }
        } else if (!s.refineDry) {
          g.say(`REFINERY: NO ${N.KIND[el].label} LEFT IN THE HOLD`, N.COLORS.amber);
          s.refineDry = true;
        }
      } else if (s.fuel >= max * R.startBelow + per) { s.refining = false; s.refineDry = false; }
    }
  };
})(window.NWH);
