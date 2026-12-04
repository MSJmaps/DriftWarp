// Areas and shortages.
//
// Every warp jump, and every time space gets stranger, you're in a new area. After the first couple of
// areas, each new one is short of one everyday supply (fuel, rations, water or ammo): less of it turns up
// in space, and stations charge more for it (and pay more for yours). The next area picks a different one.
(function (N) {
  const S = () => window.SETTINGS;
  const KINDS = ['fuel', 'food', 'water', 'ammo'];
  const NAMES = { fuel: 'FUEL', food: 'RATIONS', water: 'WATER', ammo: 'AMMO' };
  const LABELS = { fuel: 'Fuel', food: 'Rations', water: 'Water', ammo: 'Ammo' };

  // How short the area is: nothing in the first ones, then a little more each area, up to the most.
  function cutFor(area) {
    const A = S().shortages;
    const i = area - A.firstArea;
    if (i < 0) return 0;
    return A.cuts[Math.min(i, A.cuts.length - 1)];
  }

  N.newArea = function (g) {
    g.area = (g.area || 0) + 1;
    if (N.missions) N.missions.onNewArea(g); // you've lost contact with whoever gave you a job
    if (g.beacon) { g.beacon = null; if (g.say) g.say('LONG-RANGE SENSORS: LOST THE STATION. SCAN AGAIN (B).', N.COLORS.dim); }
    const cut = cutFor(g.area);
    if (cut <= 0) { g.short = null; return; }
    const before = g.short ? g.short.kind : null;
    const choices = KINDS.filter((k) => k !== before); // always a change from the last area
    g.short = { kind: choices[g.rng.int(0, choices.length - 1)], cut };
    for (const st of g.stations) st.short = g.short; // a station that's still around hears about it too
    const how = cut < 0.25 ? 'A LITTLE THIN' : cut < 0.35 ? 'THIN' : 'SCARCE';
    g.say(`SCANS: ${NAMES[g.short.kind]} ${g.short.kind === 'food' ? 'ARE' : 'IS'} ${how} IN THIS AREA.`, '#ffb000');
  };

  // Should this find of supplies be skipped, because it's what this area is short of?
  N.scarce = (g, kind) => !!(g.short && g.short.kind === kind && g.rng.chance(g.short.cut));

  // Prices for the short supply go up (both what they charge and what they pay).
  N.shortPrice = (st, id) => (st.short && st.short.kind === id ? 1 + st.short.cut * S().shortages.priceRise : 1);

  // A line for the trade screen, or ''.
  N.shortNote = (st) => (st.short
    ? `${LABELS[st.short.kind]} ${st.short.kind === 'food' ? 'are' : 'is'} short around here, so ${st.short.kind === 'food' ? 'they cost' : 'it costs'} more.` : '');
})(window.NWH);
