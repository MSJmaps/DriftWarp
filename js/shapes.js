// Strange shapes: from strange space on, some of the "rocks" in a field aren't rocks at all, but glowing
// wireframe solids tumbling in three dimensions. They're obstacles like rocks (crash into one and it hurts;
// shoot one and it shatters into smaller ones), they carry no supplies, but the smallest pieces can leave
// rare earths. Some are charged: a 'gravity' shape pulls you in, a 'spark' shape crackles electricity at
// you when you come close. Charged ones are more likely to leave rare earths.
// They're asteroids with kind 'shape', so they collide, break and drift like any rock.
(function (N) {
  const S = () => window.SETTINGS;
  const r3 = 1 / Math.sqrt(3);

  // Unit-sized solids: corners [x, y, z] and the edges between them.
  const cubeV = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const cubeE = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const ring = (n, rad, h) => {
    const v = [], e = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; v.push([Math.cos(a) * rad, Math.sin(a) * rad, -h], [Math.cos(a) * rad, Math.sin(a) * rad, h]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; e.push([i * 2, j * 2], [i * 2 + 1, j * 2 + 1], [i * 2, i * 2 + 1]); }
    return { v, e };
  };
  const SOLIDS = {
    pyramid: { v: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((p) => p.map((c) => c * r3)), e: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] },
    cube: { v: cubeV.map((p) => p.map((c) => c * r3)), e: cubeE },
    slab: { v: cubeV.map(([x, y, z]) => [x * 0.95, y * 0.32, z * 0.32]), e: cubeE },
    diamond: { v: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], e: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]] },
    star: { v: cubeV.map((p) => p.map((c) => c * r3)), e: [[0, 2], [0, 5], [0, 7], [2, 5], [2, 7], [5, 7], [1, 3], [1, 4], [1, 6], [3, 4], [3, 6], [4, 6]] }, // two tetrahedra through each other
    prism: { v: [0, 1, 2].flatMap((i) => { const a = (i / 3) * Math.PI * 2; return [[Math.cos(a) * 0.85, Math.sin(a) * 0.85, -0.55], [Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.55]]; }), e: [[0, 2], [2, 4], [4, 0], [1, 3], [3, 5], [5, 1], [0, 1], [2, 3], [4, 5]] },
    ring: ring(8, 0.95, 0.18),
  };
  const NAMES = Object.keys(SOLIDS);
  const COLORS = ['#ff5ec8', '#5ef0ff', '#ffe15e', '#7dff8a', '#ff8a3d', '#9d8cff', '#ff4f6d'];

  // Called by makeAsteroid for kind 'shape': which solid, how it tumbles, its colour.
  N.dressShape = function (rng, a) {
    a.solid = NAMES[rng.int(0, NAMES.length - 1)];
    a.color = COLORS[rng.int(0, COLORS.length - 1)];
    a.rot = [rng.range(0, 6.3), rng.range(0, 6.3), rng.range(0, 6.3)];
    const k = 1 + a.size * 0.5;
    a.tumble = [rng.range(-1, 1) * k, rng.range(-1, 1) * k, rng.range(-0.6, 0.6) * k];
    a.power = null;
    a.zapT = rng.range(0.5, 1.5);
  };

  // In a field: is this rock really a shape? (by how strange space is)
  N.rockOrShape = function (g, rng, kind) {
    if (kind !== 'rock') return kind;
    const lv = N.strangeLevel(g), share = S().shapes.share[lv] || 0;
    return share > 0 && rng.chance(share) ? 'shape' : kind;
  };

  // A fresh shape in a field may be charged.
  N.chargeShape = function (g, rng, a) {
    if (a.kind !== 'shape') return a;
    const lv = N.strangeLevel(g), p = S().shapes.charged[lv] || 0;
    if (rng.chance(p)) a.power = rng.chance(0.5) ? 'gravity' : 'spark';
    return a;
  };

  // Pieces of a broken shape: the same solid and colour, still charged.
  N.shapePiece = function (parent, piece) {
    piece.solid = parent.solid; piece.color = parent.color; piece.power = parent.power;
    return piece;
  };

  // Its corners right now, turned in 3D and flattened onto the screen: [x, y, depth -1..1].
  N.shapePoints = function (a) {
    const [ax, ay, az] = a.rot, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    return SOLIDS[a.solid].v.map(([x, y, z]) => {
      let y1 = y * cx - z * sx, z1 = y * sx + z * cx;           // around x
      let x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;          // around y
      const x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz;       // around z
      return [x3 * a.r, y3 * a.r, z2];
    });
  };
  N.shapeEdges = (a) => SOLIDS[a.solid].e;

  N.updateShapes = function (g, dt) {
    const s = g.ship, SH = S().shapes, K = N.combat;
    const pullOn = (o, a, strength, R) => {
      const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy);
      if (d > R || d < 1) return;
      const f = strength * (1 - d / R);
      o.vx += (dx / d) * f * dt; o.vy += (dy / d) * f * dt;
    };
    for (const a of g.asteroids) {
      if (a.dead || a.kind !== 'shape') continue;
      a.rot[0] += a.tumble[0] * dt; a.rot[1] += a.tumble[1] * dt; a.rot[2] += a.tumble[2] * dt;
      if (a.arcT > 0) a.arcT -= dt;
      if (!a.power || !g.alive) continue;
      const big = [1, 0.7, 0.45][a.size] || 0.45;
      if (a.power === 'gravity') {
        const R = SH.gravityRange * (0.6 + 0.4 * big);
        pullOn(s, a, SH.gravityPull * big, R);
        for (const t of s.tow || []) pullOn(t, a, SH.gravityPull * big, R);
      } else if (a.power === 'spark') {
        a.zapT -= dt;
        const d = Math.hypot(s.x - a.x, s.y - a.y);
        if (a.zapT <= 0 && d < a.r + s.r + SH.sparkRange) {
          a.zapT = g.rng.range(SH.sparkEvery[0], SH.sparkEvery[1]);
          a.arcT = 0.18; a.arcX = s.x; a.arcY = s.y;
          N.audio.zap();
          K.hurtPlayer(g, SH.sparkDamage * big, 'spark', 'charged shape');
        }
      }
    }
  };

  // Its rare earths: the smallest pieces sometimes leave some; charged ones more often.
  N.shapeRareChance = (a) => (a.power ? S().shapes.chargedRareChance : S().shapes.rareChance);
})(window.NWH);
