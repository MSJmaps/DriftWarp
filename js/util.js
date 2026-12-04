// Shared helpers: seeded random numbers, small math, colors.
window.NWH = window.NWH || {};

(function (N) {
  // A random number generator that gives the same sequence for the same seed.
  // (So one day an encounter can be shared by sharing its seed.)
  N.makeRng = function (seed) {
    let a = seed >>> 0;
    const rng = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.range = (lo, hi) => lo + (hi - lo) * rng();
    rng.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * rng());
    rng.chance = (p) => rng() < p;
    return rng;
  };

  // Pick a key from { key: weight, ... } using the weights.
  N.weighted = function (rng, weights) {
    let total = 0;
    for (const k in weights) total += weights[k];
    let r = rng() * total;
    for (const k in weights) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return Object.keys(weights)[0];
  };

  // A fixed "random" value for a grid cell, used for the background stars.
  N.hash3 = function (x, y, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1103515245);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  N.fmtTime = function (seconds) {
    const s = Math.floor(seconds);
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };

  N.COLORS = {
    green: '#33ff66',
    amber: '#ffb000',
    red: '#ff4444',
    white: '#e8f0ff',
    ice: '#9fdcff',
    dim: '#8a94a6',
    violet: '#c8a2ff',
    gold: '#ffd84a',
  };

  // Upgrade modules: what each one improves.
  N.UPGRADES = {
    engines:     { name: 'Engine Booster',     short: 'ENG',  effect: 'top speed and thrust', gain: true },
    armor:       { name: 'Armor Plating',      short: 'ARM',  effect: 'damage taken', gain: false },
    fuel:        { name: 'Fuel Injectors',     short: 'FUEL', effect: 'fuel used', gain: false },
    rations:     { name: 'Ration Recycler',    short: 'RAT',  effect: 'rations used', gain: false },
    water:       { name: 'Water Recycler',     short: 'WAT',  effect: 'water used', gain: false },
    maneuvering: { name: 'Maneuver Thrusters', short: 'TURN', effect: 'turning speed', gain: true },
    cargo:       { name: 'Cargo Expansion',    short: 'HOLD', effect: 'hold size', gain: true },
  };
  // How much a system is boosted (1.0 = stock) or how much of the stock use is left (1.0 = stock).
  // (A Cargo Expansion has its own, bigger step: see cargo.expansionStep.)
  N.upGain = (ship, type) => 1 + (type === 'cargo' ? window.SETTINGS.cargo.expansionStep : window.SETTINGS.upgrades.step) * ((ship.up && ship.up[type]) || 0);
  N.upCut = (ship, type) => Math.pow(1 - window.SETTINGS.upgrades.step, (ship.up && ship.up[type]) || 0);
  N.upTotal = (ship) => Object.values(ship.up || {}).reduce((a, b) => a + b, 0) + (N.moduleCount ? N.moduleCount(ship) : 0);
  N.upPercent = function (ship, type) {
    const U = N.UPGRADES[type];
    return U.gain ? `+${Math.round((N.upGain(ship, type) - 1) * 100)}%` : `-${Math.round((1 - N.upCut(ship, type)) * 100)}%`;
  };

  // The four supplies, with how they look and are named on screen.
  N.KIND = {
    fuel:  { label: 'FUEL',    letter: 'F', color: '#ffaa33' },
    food:  { label: 'RATIONS', letter: 'R', color: '#ffe066' },
    water: { label: 'WATER',   letter: 'W', color: '#66ccff' },
    ammo:  { label: 'AMMO',    letter: 'A', color: '#ff7777' },
    Ce: { label: 'CERIUM',     letter: 'Ce', color: '#e8e4a0', element: true },
    Nd: { label: 'NEODYMIUM',  letter: 'Nd', color: '#ff9ff3', element: true },
    Dy: { label: 'DYSPROSIUM', letter: 'Dy', color: '#7bed9f', element: true },
    Tb: { label: 'TERBIUM',    letter: 'Tb', color: '#70c1ff', element: true },
  };
})(window.NWH);
