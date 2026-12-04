// Saving. Only your ship is saved: space itself is never kept.
// When you come back, you're somewhere new. When you die, the save is gone.
(function (N) {
  const KEY = 'drift-warp-save-v1';

  N.save = {
    write(g) {
      const s = g.ship;
      try {
        localStorage.setItem(KEY, JSON.stringify({
          v: 1,
          ship: {
            vx: s.vx, vy: s.vy, angle: s.angle,
            hull: s.hull, fuel: s.fuel, food: s.food, water: s.water, pulse: s.pulse,
            weapons: s.weapons, slot: s.slot, hold: s.hold, design: s.design, up: s.up, credits: s.credits, broken: s.broken, refit: s.refit, refitOn: s.refitOn,
            tow: s.tow, // tether ships on the line (any cut loose are not saved: space never is)
            twinPulse: s.twinPulse, nanites: s.nanites, refinery: s.refinery, missiles: s.missiles, missileSel: s.missileSel, novas: s.novas, tractorBeam: s.tractorBeam && !s.beamTest, // (a free one from the testing switch isn't kept)
            weaponMount: s.weaponMount, generator: s.generator, repairDroid: s.repairDroid,
            drones: N.dronesAll(s), // the ones out flying are saved as aboard
            stowed: s.stowed, // weapons in the hold
            droneCharge: N.droneChargeAll(s), // Gun Drones still recharging (seconds left)
            novaLeft: (s.novaLeft || 0) + (s.novaT || 0), // a lit one is saved as part-used (it goes off when you stop)
          },
          time: g.time,
          area: g.area,
          bestiary: g.bestiary,
          log: (g.log || []).slice(-150),
          factions: g.factions,
          stats: g.stats,
        }));
      } catch (e) { /* saving is best-effort */ }
    },
    read() {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        return data && data.v === 1 && data.ship ? data : null;
      } catch (e) {
        return null;
      }
    },
    clear() {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
  };
})(window.NWH);
