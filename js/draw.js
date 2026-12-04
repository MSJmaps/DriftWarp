// Drawing: vector lines on black, a DOS-style ship display, and the menus.
(function (N) {
  const C = N.COLORS;
  const FONT = 'Consolas, "Lucida Console", "Courier New", monospace';
  let ctx = null, W = 0, H = 0, camX = 0, camY = 0;

  // Faction names under the ships ([I] in flight): who's who. Remembered between games.
  const TAGS_KEY = 'drift-warp-tags';
  let tagsOn = false;
  try { tagsOn = localStorage.getItem(TAGS_KEY) === '1'; } catch (e) { /* ignore */ }
  N.factionTags = {
    get on() { return tagsOn; },
    toggle(g) {
      tagsOn = !tagsOn;
      try { localStorage.setItem(TAGS_KEY, tagsOn ? '1' : '0'); } catch (e) { /* ignore */ }
      g.say(tagsOn ? 'NAMES ON' : 'NAMES OFF', C.dim);
    },
  };

  function glow(color) {
    ctx.shadowColor = color;
    ctx.shadowBlur = window.SETTINGS.graphics.glow ? 6 : 0;
  }

  // World position -> screen position (done in full precision, so it stays
  // smooth no matter how far you've drifted).
  const sx = (x) => x - camX + W / 2;
  const sy = (y) => y - camY + H / 2;
  const onScreen = (x, y, r) => Math.abs(x - camX) < W / 2 + r && Math.abs(y - camY) < H / 2 + r;

  let wobble = 0, wobbleT = 0; // in very strange space, the lines of things don't hold still
  function poly(x, y, angle, pts, color, close = true) {
    ctx.save();
    ctx.translate(sx(x), sy(y));
    ctx.rotate(angle);
    ctx.beginPath();
    const wx = (i, p) => (wobble ? Math.sin(wobbleT * 3 + i * 1.7 + p[1] * 0.1) * wobble : 0);
    ctx.moveTo(pts[0][0] + wx(0, pts[0]), pts[0][1] + wx(9, pts[0]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + wx(i, pts[i]), pts[i][1] + wx(i + 9, pts[i]));
    if (close) ctx.closePath();
    ctx.strokeStyle = color;
    glow(color);
    ctx.stroke();
    ctx.restore();
  }

  let starTint = 0;
  function stars(cx, cy) {
    const layers = [[0.04, 1, 0.3], [0.12, 1.3, 0.5], [0.3, 1.7, 0.8]]; // parallax, size, brightness
    const cell = 170;
    ctx.shadowBlur = 0;
    for (let li = 0; li < layers.length; li++) {
      const [f, size, alpha] = layers[li];
      const ox = cx * f, oy = cy * f;
      const x0 = Math.floor((ox - W / 2) / cell), x1 = Math.floor((ox + W / 2) / cell);
      const y0 = Math.floor((oy - H / 2) / cell), y1 = Math.floor((oy + H / 2) / cell);
      // Strange space tints the stars.
      ctx.fillStyle = starTint > 0 ? `hsla(${(200 + starTint * 260) % 360}, ${Math.round(starTint * 80)}%, 82%, ${alpha})` : `rgba(220,230,255,${alpha})`;
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const n = N.hash3(gx, gy, li * 11) < 0.55 ? 1 : 2;
          for (let k = 0; k < n; k++) {
            const px = (gx + N.hash3(gx, gy, li * 11 + 1 + k * 2)) * cell - ox + W / 2;
            const py = (gy + N.hash3(gx, gy, li * 11 + 2 + k * 2)) * cell - oy + H / 2;
            ctx.fillRect(px, py, size, size);
          }
        }
      }
    }
  }

  // Your ship: a forward-swept twin-tail dart.
  const SHIELD = '#66e0ff';

  // Your ship is a different random design every game (see makePlayerDesign in ship.js).
  // A drone: tiny, in its own colour. Exploders a little diamond (bigger bang, bigger diamond), the Gun Drone a
  // dart, the Guard Drone a ring. They blink.
  function drawDrone(d, t) {
    const D = window.SETTINGS.drones.types[d.type], col = d.flash > 0 ? C.white : D.color;
    const a = Math.atan2(d.vy, d.vx);
    if (D.kind === 'boom') {
      const r = { spark: 3, burst: 4, havoc: 5.5 }[d.type] || 4;
      poly(d.x, d.y, a, [[r + 2, 0], [0, -r], [-r, 0], [0, r]], col);
    } else if (D.kind === 'gun') poly(d.x, d.y, a, [[5, 0], [-3, -3], [-1, 0], [-3, 3]], col);
    else { ctx.strokeStyle = col; glow(col); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(sx(d.x), sy(d.y), 3.5, 0, Math.PI * 2); ctx.stroke(); }
    if (Math.floor(t * 4 + d.phase) % 2 === 0) { ctx.fillStyle = col; ctx.fillRect(sx(d.x) - 1, sy(d.y) - 1, 2, 2); }
  }

  // Long-range sensors (B): for a couple of seconds, an arrow out near the edge of the screen pointing at the station
  // they found, with a little station symbol and the word STATION, fading away.
  function drawBeacon(g, t) {
    const s = g.ship, b = g.beacon, st = b.st;
    const a = st ? Math.atan2(st.y - s.y, st.x - s.x) : b.angle;
    const R = Math.min(W, H) / 2 - 70, cx = W / 2 + Math.cos(a) * R, cy = H / 2 + Math.sin(a) * R;
    const age = g.time - b.shownT, show = window.SETTINGS.sensors.showSeconds;
    const col = C.green, pulse = Math.min(1, (show - age) / 0.7) * (0.7 + 0.3 * Math.sin(t * 8)); // fades out at the end
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = col; ctx.fillStyle = col; glow(col); ctx.lineWidth = 2;
    const tip = (d, w) => [cx + Math.cos(a) * d - Math.sin(a) * w, cy + Math.sin(a) * d + Math.cos(a) * w];
    ctx.beginPath(); ctx.moveTo(...tip(16, 0)); ctx.lineTo(...tip(-4, -9)); ctx.lineTo(...tip(0, 0)); ctx.lineTo(...tip(-4, 9)); ctx.closePath(); ctx.fill();
    const hx = cx - Math.cos(a) * 30, hy = cy - Math.sin(a) * 30; // a little station: a hexagon with a dot
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const q = (i / 6) * Math.PI * 2 + t * 0.3; ctx[i ? 'lineTo' : 'moveTo'](hx + Math.cos(q) * 9, hy + Math.sin(q) * 9); }
    ctx.stroke();
    ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);
    ctx.font = `12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('STATION', hx, hy + (Math.sin(a) > 0.3 ? -20 : 20));
    ctx.restore();
  }

  function drawShip(s, t) {
    const d = s.design;
    if (s.shield) {
      const R = window.SETTINGS.shield.radius + Math.sin(t * 8) * 1.5;
      ctx.save();
      ctx.globalAlpha = s.shieldFlash > 0 ? 1 : 0.55;
      ctx.beginPath();
      ctx.arc(sx(s.x), sy(s.y), R, 0, Math.PI * 2);
      ctx.strokeStyle = s.shieldFlash > 0 ? C.white : SHIELD;
      glow(SHIELD);
      ctx.lineWidth = s.shieldFlash > 0 ? 2.5 : 1.4;
      ctx.stroke();
      ctx.restore();
    }
    if (s.novaT > 0) drawNovaAura(s, t);
    else if (s.respawnT > 0 && Math.floor(s.respawnT * 6) % 2 === 0) return; // just continued: flashing, untouchable
    else if (s.invuln > 0 && Math.floor(s.invuln * 10) % 2 === 0) return; // blink after a hit
    poly(s.x, s.y, s.angle, d.shape, C.white);
    for (const line of d.details) poly(s.x, s.y, s.angle, line, C.white, false);
    if (d.capital || d.tailGun) drawCapitalGuns(s);
    const tail = d.shape.reduce((m, p) => Math.min(m, p[0]), 0);
    if (s.thrusting) {
      const L = d.r * 0.7 + Math.random() * 8;
      poly(s.x, s.y, s.angle, [[tail, -2.5], [tail - L, 0], [tail, 2.5]], C.amber, false);
    }
    if (s.reversing) {
      const L = 6 + Math.random() * 4, nx = d.r * 0.4;
      poly(s.x, s.y, s.angle, [[nx, -4], [nx + L, -8]], C.amber, false);
      poly(s.x, s.y, s.angle, [[nx, 4], [nx + L, 8]], C.amber, false);
    }
    sideFlame(s, d.r * 0.55, s.strafe);
  }

  // Tether ships: the lines first (brighter when pulled tight), then the little ships. Loose ones are dimmer.
  function drawTethers(g) {
    const s = g.ship, T = window.SETTINGS.tether;
    (s.tow || []).forEach((t, i) => {
      const a = i === 0 ? s : s.tow[i - 1], L = i === 0 ? T.length : T.linkLength;
      const tight = Math.hypot(t.x - a.x, t.y - a.y) > L - 2;
      ctx.globalAlpha = tight ? 0.85 : 0.4;
      ctx.beginPath();
      ctx.moveTo(sx(a.x), sy(a.y));
      ctx.lineTo(sx(t.x), sy(t.y));
      ctx.strokeStyle = C.green;
      glow(C.green);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.lineWidth = 1.6;
    });
    ctx.globalAlpha = 1;
    const one = (t, loose) => {
      if (!onScreen(t.x, t.y, 20)) return;
      ctx.globalAlpha = loose ? 0.6 : 1;
      const col = t.flash > 0 ? C.red : C.white;
      poly(t.x, t.y, t.angle, t.shape, col);
      for (const line of t.details) poly(t.x, t.y, t.angle, line, col, false);
      if (t.hull < t.maxHull) { // a little hull bar once it's been hit
        const w = 18, x0 = sx(t.x) - w / 2, y0 = sy(t.y) + t.r + 6;
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = C.dim; ctx.fillRect(x0, y0, w, 2);
        ctx.fillStyle = t.hull / t.maxHull < 0.35 ? C.red : C.green;
        ctx.fillRect(x0, y0, w * Math.max(0, t.hull / t.maxHull), 2);
      }
      ctx.globalAlpha = 1;
    };
    for (const t of g.loose || []) one(t, true);
    for (const t of s.tow || []) one(t, false);
  }

  // Your capital ship's side turrets: lit and tracking when a gunner is on the controller, dark when not.
  function drawCapitalGuns(s) {
    const manned = !!N.gunnerPad(), big = !!s.design.capital, gm = window.NWH.debug.game;
    const auto = !!(gm && gm.turretsAuto), nAuto = N.autoTurrets(s);
    N.capitalGuns(s).forEach((gn, i) => {
      const col = auto && i < nAuto ? C.amber : manned && !auto ? '#66e0ff' : C.dim; // amber: the autocannon has it
      const p = N.capitalGunPos(s, gn), X = sx(p.x), Y = sy(p.y);
      ctx.save();
      ctx.strokeStyle = col; glow(col); ctx.lineWidth = big ? 1.6 : 1.3;
      ctx.beginPath(); ctx.arc(X, Y, big ? 7 : 3.5, 0, Math.PI * 2); ctx.stroke();
      const L = big ? 15 : 10;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + Math.cos(gn.aim) * L, Y + Math.sin(gn.aim) * L); ctx.stroke();
      ctx.restore();
    });
    const aim = window.NWH.debug.game && window.NWH.debug.game.gunnerAim;
    if (manned && aim != null) { // the gunner's sight: a small cross out along the aim
      const X = sx(s.x) + Math.cos(aim) * 230, Y = sy(s.y) + Math.sin(aim) * 230;
      ctx.save(); ctx.strokeStyle = '#66e0ff'; glow('#66e0ff'); ctx.lineWidth = 1.2; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(X - 7, Y); ctx.lineTo(X + 7, Y); ctx.moveTo(X, Y - 7); ctx.lineTo(X, Y + 7); ctx.stroke();
      ctx.restore();
    }
  }

  // A derelict capital ship: grey and dead, with one light still blinking somewhere aboard.
  function drawHulk(h, t) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    poly(h.x, h.y, h.angle, h.shape, '#8a94a6');
    for (const line of h.details) poly(h.x, h.y, h.angle, line, '#8a94a6', false);
    ctx.globalAlpha = Math.sin(t * 3) > 0.6 ? 1 : 0.15;
    ctx.fillStyle = C.red; glow(C.red);
    ctx.fillRect(sx(h.x) + Math.cos(h.angle) * h.r * 0.3 - 2, sy(h.y) + Math.sin(h.angle) * h.r * 0.3 - 2, 4, 4);
    ctx.restore();
  }

  // A lit Nova Field: a shimmering gold-white shell, crackling with arcs and sparks.
  function drawNovaAura(s, t) {
    const R = window.SETTINGS.nova.radius, X = sx(s.x), Y = sy(s.y);
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 20);
    ctx.fillStyle = '#fff2b3'; ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(X, Y, R, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 2; ctx.strokeStyle = '#fff6cc';
    ctx.beginPath(); ctx.arc(X, Y, R + Math.sin(t * 30) * 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) { // little lightning arcs skittering over the shell
      const a = Math.random() * Math.PI * 2, span = 0.4 + Math.random() * 0.6;
      ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : '#ffd84d';
      ctx.beginPath();
      for (let k = 0; k <= 4; k++) {
        const aa = a + span * (k / 4), rr = R + (Math.random() - 0.5) * 8;
        const px = X + Math.cos(aa) * rr, py = Y + Math.sin(aa) * rr;
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 14; i++) { // sparkles
      const a = Math.random() * Math.PI * 2, rr = R * (0.5 + Math.random() * 0.8);
      ctx.globalAlpha = Math.random();
      ctx.fillRect(X + Math.cos(a) * rr - 1, Y + Math.sin(a) * rr - 1, 2, 2);
    }
    ctx.restore();
  }

  // A puff from the side thruster opposite the way the ship is sliding (dir: -1 left, 1 right).
  function sideFlame(o, w, dir) {
    if (!dir) return;
    const L = 5 + Math.random() * 5, y = -dir * w;
    poly(o.x, o.y, o.angle, [[-2, y], [0, y - dir * L], [2, y]], C.amber, false);
  }

  function drawPod(p) {
    const h = 10;
    poly(p.x, p.y, p.angle, [[-h, -h], [h, -h], [h, h], [-h, h]], C.amber);
    poly(p.x, p.y, p.angle, [[-h, -h], [h, h]], C.amber, false);
    poly(p.x, p.y, p.angle, [[h, -h], [-h, h]], C.amber, false);
  }

  function drawEnemy(e) {
    const col = e.flash > 0 ? C.white : e.color;
    poly(e.x, e.y, e.angle, e.shape, col);
    for (const d of e.details) poly(e.x, e.y, e.angle, d, col, false);
    if (e.thrusting) {
      const tx = e.shape.reduce((m, p) => Math.min(m, p[0]), 0);
      const L = e.r * 0.5 + Math.random() * e.r * 0.4;
      poly(e.x, e.y, e.angle, [[tx, -e.r * 0.2], [tx - L, 0], [tx, e.r * 0.2]], C.amber, false);
    }
    if (e.reversing) {
      const L = 5 + Math.random() * 4, nx = e.r * 0.5;
      poly(e.x, e.y, e.angle, [[nx, -e.r * 0.3], [nx + L, -e.r * 0.5]], C.amber, false);
      poly(e.x, e.y, e.angle, [[nx, e.r * 0.3], [nx + L, e.r * 0.5]], C.amber, false);
    }
    sideFlame(e, e.r * 0.6, e.strafe);
    if (e.loot && e.loot.length) { // carrying grabbed loot: little amber blips trail behind it
      const tx = e.shape.reduce((m, p) => Math.min(m, p[0]), 0);
      for (let i = 0; i < Math.min(3, e.loot.length); i++) {
        poly(e.x, e.y, e.angle, [[tx - 5 - i * 6, -2], [tx - 3 - i * 6, 0], [tx - 5 - i * 6, 2], [tx - 7 - i * 6, 0]], C.amber);
      }
    }
    if (e.capital) { // a giant: its guns, and its name underneath
      for (const m of e.mounts) drawTurret(m.x, m.y, m.turret, performance.now() / 1000);
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = e.color;
      glow(e.color);
      ctx.fillText(`${e.name.toUpperCase()}  (${e.capital === 'carrier' ? 'CARRIER' : 'CAPITAL SHIP'})`, sx(e.x), sy(e.y) + e.r + 26);
    }
    if (tagsOn && e.faction && !e.parked) { // its faction's name underneath (not the ships sitting at a station)
      ctx.font = `13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = e.faction.color;
      glow(e.faction.color);
      ctx.globalAlpha = 0.8;
      ctx.fillText(e.faction.name.toUpperCase(), sx(e.x), sy(e.y) + e.r + (e.capital ? 36 : 8));
      ctx.globalAlpha = 1;
    }
    if (e.hp < e.maxHp) { // damage bar
      const w = e.r * 2, x0 = sx(e.x) - w / 2, y0 = sy(e.y) - e.r - 12;
      ctx.shadowBlur = 0;
      ctx.fillStyle = e.color;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(x0, y0, w, 2);
      ctx.globalAlpha = 1;
      ctx.fillRect(x0, y0, w * Math.max(0, e.hp / e.maxHp), 2);
    }
  }

  function drawBullet(b) {
    const x = sx(b.x), y = sy(b.y);
    ctx.strokeStyle = b.color;
    ctx.fillStyle = b.color;
    glow(b.color);
    if (b.look && b.look.shape !== 'mine') { // a found weapon's own look
      const sz = b.look.size, sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
      const line = (len, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - ux * len, y - uy * len); ctx.lineTo(x, y); ctx.stroke(); };
      switch (b.look.shape) {
        case 'needle': line(10 + sz * 3, 1.2); break;
        case 'bolt': line(6 + sz * 2, 2 + sz * 0.5); break;
        case 'pair':
          for (const o of [-2.5, 2.5]) {
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x - ux * 7 - uy * o, y - uy * 7 + ux * o);
            ctx.lineTo(x - uy * o, y + ux * o);
            ctx.stroke();
          }
          break;
        case 'ring': ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, sz + 1.5, 0, Math.PI * 2); ctx.stroke(); break;
        case 'diamond': poly(b.x, b.y, Math.atan2(uy, ux), [[sz + 3, 0], [0, -sz], [-sz - 3, 0], [0, sz]], b.color); break;
        case 'cross': poly(b.x, b.y, b.age * 12, [[-sz - 2, 0], [sz + 2, 0]], b.color, false); poly(b.x, b.y, b.age * 12, [[0, -sz - 2], [0, sz + 2]], b.color, false); break;
        default: ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill(); // blob
      }
      ctx.lineWidth = 1.6;
      return;
    }
    if (b.proj === 'mine') { // bigger reach, bigger mine: a Hornet has a core, a Kraken has spines too
      const R = b.reach || 2, s = 4 + R, spin = b.age * (b.rushing ? 9 : 3);
      poly(b.x, b.y, spin, [[0, -s], [s, 0], [0, s], [-s, 0]], b.color);
      if (R >= 3) poly(b.x, b.y, -spin, [[0, -s / 2], [s / 2, 0], [0, s / 2], [-s / 2, 0]], b.color);
      if (R >= 4) for (let a = 0; a < 4; a++) { const c = Math.cos(spin + a * Math.PI / 2), d = Math.sin(spin + a * Math.PI / 2); poly(b.x, b.y, 0, [[c * s, d * s], [c * (s + 4), d * (s + 4)]], b.color, false); }
      if (Math.floor(b.age * (b.rushing ? 14 : 4)) % 2 === 0) ctx.fillRect(x - 1.5, y - 1.5, 3, 3); // blinks fast when it's coming
    } else if (b.proj === 'orb') { // station pulsar plasma
      ctx.beginPath();
      ctx.arc(x, y, 6 + Math.sin(b.age * 30) * 1.5, 0, Math.PI * 2);
      ctx.globalAlpha = 0.5;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    } else if (b.proj === 'slug') {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      ctx.beginPath();
      ctx.moveTo(x - (b.vx / sp) * 6, y - (b.vy / sp) * 6);
      ctx.lineTo(x, y);
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.lineWidth = 1.6;
    }
  }

  function drawPickup(p) {
    if (p.life < 5 && Math.floor(p.life * 6) % 2 === 0) return; // blinks before it drifts away
    if (p.kind === 'upgrade') { // a spinning gold star: rare and worth chasing
      const star = [];
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + p.life * 1.5, rr = i % 2 ? 6 : 14;
        star.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      poly(p.x, p.y, 0, star, C.gold);
      ctx.fillStyle = C.gold;
      glow(C.gold);
      ctx.fillRect(sx(p.x) - 2, sy(p.y) - 2, 4, 4);
      return;
    }
    if (p.kind === 'nova') { // a Nova Field: a small sparkling gold orb
      const X = sx(p.x), Y = sy(p.y);
      ctx.save();
      ctx.fillStyle = '#ffe680'; ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 16;
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(p.life * 8);
      ctx.beginPath(); ctx.arc(X, Y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(X, Y, 10 + Math.sin(p.life * 5) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }
    if (p.kind === 'missile') { // a little missile, nose turning slowly, in its own colour
      const col = window.SETTINGS.missiles.types[p.missile].color, a = p.life * 0.8;
      poly(p.x, p.y, a, [[11, 0], [-7, -4], [-4, 0], [-7, 4]], col);
      poly(p.x, p.y, a, [[-9, -6], [-5, -2]], col, false);
      poly(p.x, p.y, a, [[-9, 6], [-5, 2]], col, false);
      return;
    }
    if (p.kind === 'weapon') {
      const hex = [];
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + p.life; hex.push([Math.cos(a) * 11, Math.sin(a) * 11]); }
      poly(p.x, p.y, 0, hex, C.violet);
      ctx.fillStyle = C.violet;
      glow(C.violet);
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', sx(p.x), sy(p.y) + 1);
      return;
    }
    const k = N.KIND[p.kind];
    if (k.element) {
      const hex = [];
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hex.push([Math.cos(a) * 11, Math.sin(a) * 11]); }
      poly(p.x, p.y, 0, hex, k.color);
      ctx.fillStyle = k.color;
      glow(k.color);
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(k.letter, sx(p.x), sy(p.y) + 1);
      return;
    }
    poly(p.x, p.y, 0, [[0, -9], [9, 0], [0, 9], [-9, 0]], k.color);
    ctx.fillStyle = k.color;
    glow(k.color);
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k.letter, sx(p.x), sy(p.y) + 1);
  }

  // Faint ticks at the screen edge pointing at things just out of sight.
  function drawSensors(g) {
    const R = window.SETTINGS.sensors.range;
    if (!R) return;
    const s = g.ship, seen = new Set();
    const mx = W / 2 - 16, my = H / 2 - 16;
    const tick = (o, color, tag) => {
      const dx = o.x - s.x, dy = o.y - s.y;
      if (onScreen(o.x, o.y, o.r)) return;
      const d2 = dx * dx + dy * dy;
      if (d2 > R * R) return;
      const ang = Math.atan2(dy, dx);
      const key = tag + Math.round(ang * 18);
      if (seen.has(key)) return;
      seen.add(key);
      const c = Math.cos(ang), sn = Math.sin(ang);
      const t = Math.min(mx / Math.max(Math.abs(c), 1e-6), my / Math.max(Math.abs(sn), 1e-6));
      const px = W / 2 + c * t, py = H / 2 + sn * t;
      ctx.globalAlpha = 0.2 + 0.6 * (1 - Math.sqrt(d2) / R);
      ctx.beginPath();
      ctx.moveTo(px - c * 9, py - sn * 9);
      ctx.lineTo(px, py);
      ctx.strokeStyle = color;
      glow(color);
      ctx.stroke();
    };
    for (const a of g.asteroids) tick(a, a.kind === 'shape' ? a.color : a.kind === 'ice' ? C.ice : a.kind === 'crystal' ? CRYSTAL : C.dim, 'a');
    for (const v of g.vortices) tick({ x: v.x, y: v.y, r: v.R * 0.5 }, CRYSTAL, 'v');
    for (const p of g.pods) tick(p, C.amber, 'p');
    for (const st of g.stations) tick(st, N.stationHostile(st) ? C.red : C.green, 's');
    for (const m of g.monsters) if (!m.dead) tick(m, m.color, m.type === 'leviathan' ? 'L' : 'm');
    for (const e of g.enemies) tick(e, e.wingman ? C.green : N.hostileToPlayer(e) ? C.red : e.color, 'e');
    for (const p of g.pickups) if (p.kind === 'upgrade') tick(p, C.gold, 'u');
    for (const t of g.loose || []) tick(t, C.white, 't'); // tether ships you cut loose
    for (const p of g.pickups) if (p.kind === 'missile') tick(p, window.SETTINGS.missiles.types[p.missile].color, 'x');
    for (const p of g.pickups) if (p.kind === 'nova') tick(p, '#ffe680', 'n');
    for (const h of g.hulks || []) tick(h, '#8a94a6', 'h');
    for (const e of g.enemies) if (e.loot && e.loot.some((i) => i.upgrade)) tick(e, C.gold, 'u');
    ctx.globalAlpha = 1;
  }

  // Spare ships (old arcade style): a little outline of your ship for each one in reserve, in a row just above the
  // ship panel. A new one appears beside the others when you earn it.
  // The east end of the same row: the score as it stands, climbing as you play (amber once you've paid to continue).
  function drawSpareShips(g, panelTop, panelRight) {
    const s = g.ship, d = s.design, spare = g.stats.hardcore ? 0 : Math.max(0, (g.stats.lives ?? window.SETTINGS.lives.start) - 1);
    const k = 8 / (d.r || 12), y = panelTop - 14, shown = Math.min(spare, 5); // (5 at most, then "+N": room for the score)
    ctx.save();
    ctx.strokeStyle = C.green; glow(C.green); ctx.lineWidth = 1.3;
    for (let i = 0; i < shown; i++) {
      const cx = 24 + i * 24;
      ctx.beginPath();
      d.shape.forEach(([px, py], j) => { const x = cx + py * k, yy = y - px * k; j ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }); // nose up
      ctx.closePath(); ctx.stroke();
    }
    ctx.font = `12px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.dim;
    const x = 24 + shown * 24 - 6;
    if (spare > shown) ctx.fillText(`+${spare - shown}`, x, y);
    if (g.stats.hardcore) { ctx.fillStyle = C.red; glow(C.red); ctx.fillText('HARDCORE', 18, y); } // no spares, ever
    const col = g.stats.continues ? C.amber : C.gold;
    ctx.font = `13px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = col; glow(col);
    ctx.fillText(`SCORE ${N.scoreParts(g).total.toLocaleString()}`, panelRight, y);
    ctx.restore();
  }

  function drawHud(g, t) {
    const S = window.SETTINGS, s = g.ship;
    const BAR = 16, INNER = BAR + 14;
    const blink = Math.floor(t * 3) % 2 === 0;
    let title = `═ ${s.design.name.toUpperCase()} `;
    if (title.length > INNER) title = title.slice(0, INNER);
    const lines = [['╔' + title.padEnd(INNER, '═') + '╗', C.green]];
    const row = (label, val, max, fixedColor) => {
      const f = Math.max(0, Math.min(1, val / max));
      const color = fixedColor || (f < 0.2 ? (blink ? C.red : C.amber) : f < 0.4 ? C.amber : C.green);
      // The bar itself is drawn as separate segments below, in the gap left here.
      lines.push([`║ ${label.padEnd(7)} ${' '.repeat(BAR)} ${String(Math.ceil(Math.max(0, val))).padStart(3)} ║`, color, f]);
    };
    row('HULL', s.hull, N.maxOf(s, 'hull'));
    row('FUEL', s.fuel, N.maxOf(s, 'fuel'));
    row('RATIONS', s.food, N.maxOf(s, 'food'));
    row('WATER', s.water, N.maxOf(s, 'water'));
    row('PULSE', s.pulse, N.maxOf(s, 'pulse'), s.pulse < S.pulse.perShot ? C.amber : '#66e0ff');
    // Upgrades
    const ups = N.upTotal(s);
    row('UPGRADE', ups, S.upgrades.max, ups ? C.gold : C.dim);
    const have = Object.keys(N.UPGRADES).filter((k) => s.up[k] > 0).map((k) => `${N.UPGRADES[k].short} ${s.up[k]}`)
      .concat(N.modulesFitted(s).map((k) => (k === 'refinery' ? `REF ${s.refinery}` : N.MODULES[k].short)));
    let upLine = have.length ? have.join('  ') : 'none yet';
    if (upLine.length > INNER - 1) upLine = have.join(' ');
    lines.push([`║ ${upLine.slice(0, INNER - 1).padEnd(INNER - 1)}║`, have.length ? C.gold : C.dim]);
    lines.push(['╟' + '─'.repeat(INNER) + '╢', C.green]);
    lines.push([`║ ${`CREDITS ${Math.floor(s.credits).toLocaleString()}`.padEnd(INNER - 1)}║`, s.credits > 0 ? C.gold : C.dim]);
    // Cargo hold
    const used = N.holdUsed(s), cap = N.holdCapacity(s), h = s.hold;
    const n = (v) => String(Math.floor(v));
    lines.push(['╟' + '─ CARGO HOLD [J] '.padEnd(INNER, '─') + '╢', C.green]);
    lines.push([`║ ${`${n(used)} / ${n(cap)} tons`.padEnd(INNER - 1)}║`, used >= cap - 0.5 ? C.amber : C.green]);
    lines.push([`║ ${`FUEL ${n(h.fuel)}   RATIONS ${n(h.food)}`.padEnd(INNER - 1)}║`, used > 0 ? C.green : C.dim]);
    lines.push([`║ ${`WATER ${n(h.water)}   AMMO ${n(h.ammo)}`.padEnd(INNER - 1)}║`, used > 0 ? C.green : C.dim]);
    const re = h.Ce + h.Nd + h.Dy + h.Tb;
    lines.push([`║ ${`Ce ${n(h.Ce)}  Nd ${n(h.Nd)}  Dy ${n(h.Dy)}  Tb ${n(h.Tb)}`.padEnd(INNER - 1)}║`, re > 0 ? '#ff9ff3' : C.dim]);
    lines.push(['╟' + '─'.repeat(INNER) + '╢', C.green]);
    const speed = Math.round(Math.hypot(s.vx, s.vy));
    lines.push([`║ ${`VEL ${String(speed).padStart(3)}  ADRIFT ${N.fmtTime(g.time)}`.padEnd(INNER - 1)}║`, C.green]);
    const WP = S.warp;
    let warpText = 'READY  [0]', warpColor = C.green;
    if (g.warpSpool >= 0) { warpText = 'SPOOLING...'; warpColor = C.amber; }
    else if (g.warpCooldown > 0) { warpText = `RECHARGING ${Math.ceil(g.warpCooldown)}s`; warpColor = C.dim; }
    else if (s.fuel < N.warpCost(s)) { warpText = `NEEDS ${N.warpCost(s)} FUEL`; warpColor = C.dim; }
    lines.push([`║ ${`WARP  ${warpText}`.padEnd(INNER - 1)}║`, warpColor]);
    const job = N.missions.line(g);
    if (job) lines.push([`║ ${`JOB  ${job}`.slice(0, INNER - 1).padEnd(INNER - 1)}║`, C.gold]);
    const br = s.broken, part = (k, label) => (br[k] ? 'xxx' : label);
    const anyBroken = br.main || br.reverse || br.left || br.right;
    lines.push([`║ ${`THRUST ${part('main', 'MAIN')} ${part('reverse', 'NOSE')} ${part('left', 'LEFT')} ${part('right', 'RIGHT')}`.padEnd(INNER - 1)}║`, anyBroken ? (blink ? C.red : C.amber) : C.dim]);
    for (const e of g.enemies) {
      if (!e.wingman || e.dead) continue;
      const m = Math.floor(e.wingT / 60), sec = String(Math.floor(e.wingT % 60)).padStart(2, '0');
      lines.push([`║ ${`WING  ${e.name.toUpperCase()} ${m}:${sec}`.slice(0, INNER - 1).padEnd(INNER - 1)}║`, e.color]);
    }
    if ((s.tow && s.tow.length) || (g.loose && g.loose.length)) { // tether ships: each one's hull, and any cut loose
      const hulls = (s.tow || []).map((t) => Math.ceil(Math.max(0, t.hull))).join(' ');
      const loose = g.loose && g.loose.length ? `  LOOSE ${g.loose.length}` : '';
      const low = (s.tow || []).some((t) => t.hull / t.maxHull < 0.35);
      lines.push([`║ ${`TOW ${hulls || '-'}${loose}  [C]`.slice(0, INNER - 1).padEnd(INNER - 1)}║`, low ? (blink ? C.red : C.amber) : C.white]);
    }
    if (N.hasTurrets(s)) { // the turrets need a second player on a controller
      const manned = !!N.gunnerPad(), nG = N.capitalGuns(s).length, nA = N.autoTurrets(s);
      const text = g.turretsAuto ? 'TURRETS  AUTOCANNON' : manned ? 'TURRETS  GUNNER ON STATION' : 'TURRETS  NO GUNNER';
      lines.push([`║ ${text.padEnd(INNER - 1)}║`, g.turretsAuto ? C.amber : manned ? '#66e0ff' : C.dim]);
      if (nA) { // the autocannon: on or off (G), and how battered it is
        const off = s.design.autoOff, w = Math.round(N.autoWear(s) * 100);
        const auto = `AUTO ${off ? 'OFF' : 'ON'}${nG > 1 ? ` ${nA}/${nG}` : ''}${w ? `  DMG ${w}%` : ''}`;
        lines.push([`║ ${`${auto.padEnd(INNER - 6)}[G]`.padEnd(INNER - 1)}║`, off ? C.dim : w >= 50 ? C.red : C.amber]);
      }
    }
    const shieldText = s.shield ? `ON  -${window.SETTINGS.shield.fuelPerSecond} FUEL/s` : s.fuel > 0 ? 'OFF  [F]' : 'NO FUEL';
    lines.push([`║ ${`FIELD ${shieldText}`.padEnd(INNER - 1)}║`, s.shield ? SHIELD : C.dim]);
    lines.push(['╚' + '═'.repeat(INNER) + '╝', C.green]);

    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lh = 18;
    const cw = ctx.measureText('M').width;
    let y = H - lines.length * lh - 14;
    drawSpareShips(g, y, 14 + ctx.measureText(lines[0][0]).width - cw * 0.5); // (the panel's right edge)
    for (const [text, color, frac] of lines) {
      ctx.fillStyle = color;
      glow(color);
      ctx.fillText(text, 14, y);
      if (frac !== undefined) {
        const lit = Math.round(frac * BAR);
        const x0 = 14 + cw * 10; // after "║ RATIONS "
        for (let i = 0; i < BAR; i++) {
          ctx.globalAlpha = i < lit ? 1 : 0.18;
          ctx.fillRect(x0 + i * cw + 1, y + 3, cw - 2, lh - 9);
        }
        ctx.globalAlpha = 1;
      }
      y += lh;
    }

    // Ship's log, south-east corner
    ctx.textAlign = 'right';
    let my = H - 22;
    for (let i = g.messages.length - 1; i >= 0; i--) {
      const m = g.messages[i];
      const alpha = m.age < 8 ? 1 : Math.max(0, 1 - (m.age - 8) / 4);
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = m.color;
      glow(m.color);
      ctx.fillText('> ' + m.text, W - 16, my);
      my -= lh;
    }
    ctx.globalAlpha = 1;
  }

  // Weapon rack, north-west corner.
  function drawWeapons(g) {
    const s = g.ship, INNER = 32;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lh = 18;
    let y = 14;
    const put = (text, color) => { ctx.fillStyle = color; glow(color); ctx.fillText(text, 14, y); y += lh; };
    put('╔' + `═ WEAPONS ${s.weapons.length - 1 + (s.tractorBeam ? 1 : 0)}/${N.hardpointsAll(s)} HARD POINTS `.padEnd(INNER, '═') + '╗', C.green);
    s.weapons.forEach((w, i) => {
      const sel = i === s.slot;
      const room = INNER - 11; // the name's space, leaving at least one gap before the ammo column
      let name = w.name;
      if (w.starter && s.refit && s.refitOn) { // e.g. "Pulse Blaster Fan", or "Pulse Tail Gun" when the long name won't fit
        const refit = N.REFITS[s.refit].name.replace(' Refit', '');
        name = `${w.name} ${refit}`.length <= room ? `${w.name} ${refit}` : `Pulse ${refit}`;
      }
      if (name.length > room) name = name.slice(0, room - 1) + '…';
      const count = w.starter ? 'PULSE' : w.energy ? `${w.pulseCost}P` : w.rounds > 0 ? `x${w.rounds}` : 'EMPTY';
      const line = `${sel ? '>' : ' '}${i + 1} ${name}`.padEnd(INNER - 7) + count.padStart(5);
      put(`║ ${line.padEnd(INNER - 1)}║`, !w.energy && w.rounds <= 0 ? C.red : sel ? (w.look ? w.look.color : C.violet) : C.dim);
    });
    if (s.stowed && s.stowed.length) put(`║ ${`  +${s.stowed.length} in the hold`.padEnd(INNER - 5) + '[J] '}║`, C.dim);
    if (s.twinPulse) put(`║ ${'  Twin Pulse: every shot fires twice'.slice(0, INNER - 1).padEnd(INNER - 1)}║`, '#66e0ff');
    if (s.generator) put(`║ ${'  Generator: Pulse refills 2x'.slice(0, INNER - 1).padEnd(INNER - 1)}║`, '#66e0ff');
    if (s.repairDroid) put(`║ ${'  Repair Droid: hull mends 2x'.slice(0, INNER - 1).padEnd(INNER - 1)}║`, '#9dffb0');
    if (s.novas > 0 || s.novaT > 0 || s.novaLeft > 0) {
      const state = s.novaT > 0 ? '  BURNING' : s.novaLeft > 0 ? ' +1 part-used' : '';
      put(`║ ${`  Nova Field x${s.novas || 0}${state}`.slice(0, INNER - 5).padEnd(INNER - 5) + '[V] '}║`, '#ffe680');
    }
    const aboard = N.dronesAboard(s), out = (s.droneOut || []).length;
    if (aboard || out) { // drones: what's in the bay, or how many are out
      const DT = window.SETTINGS.drones.types;
      const list = N.DRONE_ORDER.filter((k) => s.drones[k]).map((k) => `${s.drones[k]} ${DT[k].short}`).join(' ');
      const ch = N.dronesCharging(s);
      const text = out ? `  Drones out: ${out}${aboard ? ' +' + aboard : ''}` : `  Drones: ${list}`;
      put(`║ ${text.slice(0, INNER - 5).padEnd(INNER - 5) + '[R] '}║`, '#9ad7ff');
      if (ch) put(`║ ${`    ${ch} Gun Drone${ch > 1 ? 's' : ''} charging`.slice(0, INNER - 1).padEnd(INNER - 1)}║`, C.dim);
    }
    if (s.tractorBeam) {
      const on = g.beamOn ? 'PULLING' : g.beamMode ? 'ON R-CLICK' : '';
      put(`║ ${`  Tractor beam ${on}`.slice(0, INNER - 5).padEnd(INNER - 5) + '[T] '}║`, g.beamMode ? window.SETTINGS.tractorBeam.color : C.dim);
    }
    if (N.missileTotal(s)) { // missiles: the kind you'd fire next, and how many of each you carry
      const MT = window.SETTINGS.missiles.types, sel = MT[s.missileSel];
      put('╟' + '─ MISSILES  right-click ─'.padEnd(INNER, '─') + '╢', C.green);
      const n = s.missiles[s.missileSel] || 0;
      put(`║ ${`>${sel.name} x${n} (${sel.damage})`.padEnd(INNER - 5) + '[X] '.padEnd(4)}║`, n ? sel.color : C.dim);
      const rest = N.MISSILE_ORDER.filter((k) => k !== s.missileSel && s.missiles[k]).map((k) => `${MT[k].name} ${s.missiles[k]}`).join('  ');
      if (rest) put(`║ ${rest.slice(0, INNER - 1).padEnd(INNER - 1)}║`, C.dim);
    }
    put('╚' + '═'.repeat(INNER) + '╝', C.green);
  }

  // The gunner's panel (top right, capital ships only): the turrets' weapon choices, picked with LB / RB.
  function drawGunnerPanel(g) {
    const s = g.ship, INNER = 32, manned = !!N.gunnerPad();
    ctx.font = `15px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const cw = ctx.measureText('M').width, x = W - (INNER + 2) * cw - 14, lh = 18;
    let y = 14;
    const put = (text, color) => { ctx.fillStyle = color; glow(color); ctx.fillText(text, x, y); y += lh; };
    if (g.turretsAuto) put('╔' + '═ AUTOCANNON '.padEnd(INNER, '═') + '╗', C.amber);
    else put('╔' + `═ GUNNER ${manned ? '' : '(NO CONTROLLER) '}`.padEnd(INNER, '═') + '╗', manned ? '#66e0ff' : C.dim);
    N.gunnerSlots(s).forEach((w, i) => {
      const sel = i === (s.gunSlot || 0);
      let name = w ? w.name : 'Turret Cannon';
      if (name.length > INNER - 11) name = name.slice(0, INNER - 12) + '…';
      const SS = window.SETTINGS, cannonCost = SS.pulse.perShot * (s.design.capital ? SS.flagship.turretPulse : SS.twoPlayer.turretPulse);
      const count = !w ? (cannonCost ? `${+cannonCost.toFixed(2)}P` : 'FREE') : w.energy ? `${w.pulseCost}P` : w.rounds > 0 ? `x${w.rounds}` : 'EMPTY';
      const line = `${sel ? '>' : ' '} ${name}`.padEnd(INNER - 7) + count.padStart(5);
      const color = !manned ? C.dim : w && !w.energy && w.rounds <= 0 ? C.red : sel ? (w && w.look ? w.look.color : '#66e0ff') : C.dim;
      put(`║ ${line.padEnd(INNER - 1)}║`, color);
    });
    put(`║ ${'  LB / RB switch   RT fire'.padEnd(INNER - 1)}║`, C.dim);
    put('╚' + '═'.repeat(INNER) + '╝', manned ? '#66e0ff' : C.dim);
  }

  // ---------------- missiles ----------------
  function drawMissile(m) {
    const t = window.SETTINGS.missiles.types[m.type], L = m.type === 'dart' ? 7 : m.type === 'lancer' ? 9 : 12;
    poly(m.x, m.y, m.angle, [[L, 0], [-L * 0.6, -3], [-L * 0.4, 0], [-L * 0.6, 3]], t.color);
    poly(m.x, m.y, m.angle, [[-L * 0.5, 0], [-L * 0.5 - 4 - Math.random() * 6, 0]], C.amber, false);
  }

  // The painted target: red brackets closing in on it, turning slowly.
  function drawPainted(g, t) {
    const o = g.painted;
    if (!o || o.dead || o.gone || !onScreen(o.x, o.y, (o.r || 10) + 30)) return;
    const R = (o.r || 10) + 10 + Math.sin(t * 6) * 2, X = sx(o.x), Y = sy(o.y), a0 = t * 0.8;
    ctx.save();
    ctx.strokeStyle = C.red; glow(C.red); ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * Math.PI / 2;
      ctx.beginPath();
      ctx.arc(X, Y, R, a - 0.35, a + 0.35);
      ctx.stroke();
    }
    ctx.font = `11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = C.red;
    ctx.fillText('LOCKED', X, Y - R - 8);
    ctx.restore();
  }

  // Your tractor beam: a dashed lock ring on what it's locked on to, and while it pulls, shimmering lines
  // from your nose to it.
  function drawBeam(g, t) {
    const o = g.beamLock, col = window.SETTINGS.tractorBeam.color, s0 = g.ship;
    const ringAge = g.time - (g.beamRingT ?? -99), RING = 2.5; // its reach: shown for a moment after T (or a miss), then gone
    if (g.beamMode && g.alive !== false && ringAge < RING) {
      ctx.save();
      ctx.strokeStyle = col; ctx.globalAlpha = 0.3 * Math.min(1, (RING - ringAge) / 1); ctx.lineWidth = 1; ctx.setLineDash([2, 10]);
      ctx.beginPath(); ctx.arc(sx(s0.x), sy(s0.y), window.SETTINGS.tractorBeam.range, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!o || o.dead || o.gone) return;
    const s = s0, R = (o.r || 10) + 8 + Math.sin(t * 5) * 2, X = sx(o.x), Y = sy(o.y);
    ctx.save();
    ctx.strokeStyle = col; glow(col); ctx.lineWidth = 1.5;
    if (onScreen(o.x, o.y, (o.r || 10) + 30)) {
      ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.arc(X, Y, R, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (!g.beamOn) { ctx.font = `11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('TRACTOR LOCK', X, Y - R - 8); }
    }
    if (g.beamOn) {
      const a = Math.atan2(o.y - s.y, o.x - s.x), px = -Math.sin(a), py = Math.cos(a);
      const x0 = sx(s.x) + Math.cos(a) * s.r, y0 = sy(s.y) + Math.sin(a) * s.r;
      const w = (o.r || 10) * 0.8;
      for (let i = -1; i <= 1; i++) {
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 14 + i * 2);
        ctx.setLineDash([6, 6]); ctx.lineDashOffset = t * 60; // the dashes run towards you
        ctx.beginPath(); ctx.moveTo(x0 + px * i * 3, y0 + py * i * 3); ctx.lineTo(X + px * i * w, Y + py * i * w); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // A big blast: a white flash bursts open, then folds in on itself to a single bright point.
  function drawFlashes(g) {
    ctx.save();
    for (const f of g.flashes || []) {
      const p = f.t / f.dur, X = sx(f.x), Y = sy(f.y);
      let r, a;
      if (p < 0.22) { r = f.R * (p / 0.22); a = 1; }                          // bursting open
      else if (p < 0.75) { const q = (p - 0.22) / 0.53; r = f.R * Math.pow(1 - q, 1.6); a = 1; } // collapsing in
      else { r = 2 + 5 * (1 - (p - 0.75) / 0.25); a = 1 - (p - 0.75) / 0.25; }               // the last bright point
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#bfe8ff'; ctx.shadowBlur = f.big ? 40 : 12;
      ctx.beginPath(); ctx.arc(X, Y, Math.max(1, r), 0, Math.PI * 2); ctx.fill();
      if (f.big && p < 0.5) { // a thin shock ring racing outward
        ctx.globalAlpha = 0.6 * (1 - p * 2);
        ctx.strokeStyle = '#d9f4ff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(X, Y, f.R * (0.6 + p * 3), 0, Math.PI * 2); ctx.stroke();
      }
    }
    // What's left of whatever was there: glittering specks drifting apart.
    for (const q of g.quanta || []) {
      ctx.globalAlpha = Math.min(1, q.life / 1.5) * (0.5 + 0.5 * Math.sin(q.ph));
      ctx.fillStyle = q.hue ? `hsl(${q.hue}, 100%, 80%)` : '#ffffff';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 6;
      ctx.fillRect(sx(q.x) - 1, sy(q.y) - 1, 2, 2);
    }
    ctx.restore();
  }

  const CRYSTAL = '#c77dff';

  // A gravity well: spiral arms turning round a bright, deadly centre.
  function drawVortex(v) {
    const fade = Math.max(0, Math.min(1, v.age / 3, (v.life - v.age) / 3));
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.6 * fade;
    ctx.strokeStyle = CRYSTAL;
    glow(CRYSTAL);
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const r = v.core + (i / 30) * (v.R * 0.6);
        const a = v.angle + arm * Math.PI / 2 - v.spin * r * 0.02;
        const px = sx(v.x) + Math.cos(a) * r, py = sy(v.y) + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(sx(v.x), sy(v.y), v.core, 0, Math.PI * 2);
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // ---------------- monsters ----------------
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    glow(color);
    ctx.stroke();
  }

  // A wavy line trailing behind something (tentacles).
  function tentacle(x, y, angle, len, phase, color, amp) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, along = t * len, sway = Math.sin(phase * 3 + t * 5) * amp * t;
      const px = x + Math.cos(angle) * along - Math.sin(angle) * sway;
      const py = y + Math.sin(angle) * along + Math.cos(angle) * sway;
      if (i === 0) ctx.moveTo(sx(px), sy(py)); else ctx.lineTo(sx(px), sy(py));
    }
    ctx.strokeStyle = color;
    glow(color);
    ctx.stroke();
  }

  // A creature from the parts kit: its body, then its add-ons, all from its species card.
  function drawKit(m) {
    const sp = m.sp, A = sp.addons, r = m.r, col = m.flash > 0 || m.windup > 0 ? C.white : m.color;
    const ph = m.phase, back = m.angle + Math.PI;
    if (m.egg > 0) { // an egg, pulsing faster as it gets ready to hatch
      const k = 1 + 0.15 * Math.sin(ph * (4 + (6 - m.egg) * 2));
      poly(m.x, m.y, m.angle, [[r * 0.9 * k, 0], [0, -r * 0.6 * k], [-r * 0.9 * k, 0], [0, r * 0.6 * k]], m.color);
      return;
    }
    if (m.hidden) { poly(m.x, m.y, m.angle * 0.1, m.rockVerts, C.white); return; } // pretending to be a rock
    // Tentacles and fins go behind the body.
    for (let i = 0; i < A.tentacles; i++) {
      const off = A.tentacles > 1 ? (i / (A.tentacles - 1) - 0.5) * r * 1.2 : 0;
      tentacle(m.x + Math.cos(back) * r * 0.7 - Math.sin(back) * off, m.y + Math.sin(back) * r * 0.7 + Math.cos(back) * off,
        back + (i / Math.max(1, A.tentacles) - 0.5) * 0.5, r * 1.6, ph + i, col, r * 0.3);
    }
    for (let i = 0; i < A.fins; i++) {
      const side = i % 2 ? 1 : -1, along = -0.2 - Math.floor(i / 2) * 0.4, flap = 1 + 0.3 * Math.sin(ph * 5 + i);
      poly(m.x, m.y, m.angle, [[r * along, side * r * 0.6], [r * (along - 0.5), side * r * 1.3 * flap], [r * (along - 0.4), side * r * 0.5]], col, false);
    }
    // The body.
    switch (sp.body) {
      case 'chain':
        for (let i = m.segments.length - 1; i >= 0; i--) circle(m.segments[i].x, m.segments[i].y, m.segments[i].r, col);
        circle(m.x, m.y, r, col);
        break;
      case 'shell': {
        const pts = [], n = Math.max(6, A.spikes || 8);
        for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.65 : r * 1.15; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
        poly(m.x, m.y, ph * 0.4, pts, col);
        break;
      }
      case 'manta': {
        const flap = 1 + 0.25 * Math.sin(ph * 4);
        poly(m.x, m.y, m.angle, [[r * 0.9, 0], [-r * 0.2, -r * 1.1 * flap], [-r * 0.5, 0], [-r * 0.2, r * 1.1 * flap]], col);
        poly(m.x, m.y, m.angle, [[-r * 0.5, 0], [-r * 1.4, 0]], col, false);
        break;
      }
      case 'ring': {
        circle(m.x, m.y, r, col);
        circle(m.x, m.y, r * 0.55, col);
        for (let i = 0; i < 6; i++) { const a = ph * 0.8 + (i / 6) * Math.PI * 2; poly(m.x, m.y, a, [[r * 0.55, 0], [r, 0]], col, false); }
        break;
      }
      case 'lattice': {
        const hex = [], tri1 = [], tri2 = [];
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; hex.push([Math.cos(a) * r, Math.sin(a) * r]); (i % 2 ? tri2 : tri1).push([Math.cos(a) * r, Math.sin(a) * r]); }
        const rot = ph * 0.3;
        poly(m.x, m.y, rot, hex, col); poly(m.x, m.y, rot, tri1, col); poly(m.x, m.y, rot, tri2, col);
        break;
      }
      case 'cluster':
        for (let i = 0; i < sp.orbs; i++) {
          const a = ph * 1.2 + (i / sp.orbs) * Math.PI * 2;
          circle(m.x + Math.cos(a) * r * 0.55, m.y + Math.sin(a) * r * 0.55, r * 0.38, col);
        }
        break;
      default: { // blob
        const pts = [];
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, rr = r * (1 + 0.12 * Math.sin(ph * 3 + i * 1.3)); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
        poly(m.x, m.y, 0, pts, col);
      }
    }
    // Spikes (on anything but a shell, which is all spikes already), plates, jaws, eyes, core.
    if (A.spikes && sp.body !== 'shell') for (let i = 0; i < A.spikes; i++) {
      const a = (i / A.spikes) * Math.PI * 2 + ph * 0.2;
      poly(m.x, m.y, a, [[r, 0], [r * 1.45, 0]], col, false);
    }
    for (let i = 0; i < A.plates; i++) {
      const a0 = m.angle - 0.9 + (i / Math.max(1, A.plates)) * 1.8, a1 = a0 + 1.6 / Math.max(1, A.plates);
      ctx.beginPath();
      ctx.arc(sx(m.x), sy(m.y), r * 1.15, a0, a1);
      ctx.strokeStyle = col; glow(col); ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineWidth = 1.6;
    }
    if (A.jaws) {
      const open = 0.25 + Math.abs(Math.sin(ph * 6)) * 0.3 + m.biteAnim;
      poly(m.x, m.y, m.angle, [[r * 0.7, -r * 0.45], [r * 1.5, -r * open * 1.6]], col, false);
      poly(m.x, m.y, m.angle, [[r * 0.7, r * 0.45], [r * 1.5, r * open * 1.6]], col, false);
    }
    for (let i = 0; i < A.eyes; i++) {
      const off = A.eyes > 1 ? (i / (A.eyes - 1) - 0.5) * r * 0.9 : 0;
      const ex = m.x + Math.cos(m.angle) * r * 0.55 - Math.sin(m.angle) * off, ey = m.y + Math.sin(m.angle) * r * 0.55 + Math.cos(m.angle) * off;
      ctx.fillStyle = col; glow(col);
      ctx.fillRect(sx(ex) - 1.5, sy(ey) - 1.5, 3, 3);
    }
    if (A.core) {
      ctx.beginPath();
      ctx.arc(sx(m.x), sy(m.y), r * (0.18 + 0.06 * Math.sin(ph * 5)), 0, Math.PI * 2);
      ctx.fillStyle = col; glow(col); ctx.globalAlpha = 0.7; ctx.fill(); ctx.globalAlpha = 1;
    }
    if (m.zapT > 0 && m.zapTo) { // lightning
      ctx.beginPath();
      ctx.moveTo(sx(m.x), sy(m.y));
      for (let i = 1; i <= 6; i++) {
        const k = i / 6;
        ctx.lineTo(sx(m.x + (m.zapTo.x - m.x) * k) + (i < 6 ? (Math.random() - 0.5) * 18 : 0), sy(m.y + (m.zapTo.y - m.y) * k) + (i < 6 ? (Math.random() - 0.5) * 18 : 0));
      }
      ctx.strokeStyle = C.white; glow(m.color); ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1.6;
    }
    if (m.hp < m.maxHp && r >= 10) { // damage bar
      const w = Math.min(120, r * 2.5), x0 = sx(m.x) - w / 2, y0 = sy(m.y) - r * 1.3 - 10;
      ctx.shadowBlur = 0; ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.3; ctx.fillRect(x0, y0, w, 3);
      ctx.globalAlpha = 1; ctx.fillRect(x0, y0, w * Math.max(0, m.hp / m.maxHp), 3);
    }
  }

  // A rock. One with something inside looks like any other, until it starts to shake and crack.
  // A strange shape: a wireframe solid turning in 3D. Edges at the front are bright, edges at the back dim.
  // A pulling shape breathes a faint ring inward; a crackling one flickers with little sparks.
  function drawShape(a, t) {
    const pts = N.shapePoints(a), X = sx(a.x), Y = sy(a.y);
    ctx.save();
    ctx.strokeStyle = a.color;
    glow(a.color);
    ctx.lineWidth = 1.5;
    for (const [i, j] of N.shapeEdges(a)) {
      const p = pts[i], q = pts[j], z = (p[2] + q[2]) / 2;
      ctx.globalAlpha = 0.3 + 0.7 * (z + 1) / 2;
      ctx.beginPath();
      ctx.moveTo(X + p[0], Y + p[1]);
      ctx.lineTo(X + q[0], Y + q[1]);
      ctx.stroke();
    }
    if (a.power === 'gravity') { // rings drifting inward, again and again
      for (let k = 0; k < 2; k++) {
        const f = ((t * 0.5 + k * 0.5) % 1);
        ctx.globalAlpha = 0.25 * f;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(X, Y, a.r * (1.2 + 2.2 * (1 - f)), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (a.power === 'spark') { // little sparks jumping off the corners
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#e8fbff';
      glow('#bff6ff');
      for (const p of pts) {
        if (Math.random() > 0.25) continue;
        const ang = Math.random() * 6.3, L = 4 + Math.random() * a.r * 0.5;
        ctx.beginPath();
        ctx.moveTo(X + p[0], Y + p[1]);
        ctx.lineTo(X + p[0] + Math.cos(ang) * L * 0.5 + (Math.random() - 0.5) * 4, Y + p[1] + Math.sin(ang) * L * 0.5 + (Math.random() - 0.5) * 4);
        ctx.lineTo(X + p[0] + Math.cos(ang) * L, Y + p[1] + Math.sin(ang) * L);
        ctx.stroke();
      }
      if (a.arcT > 0) { // the crackle that hit you: a jagged bolt
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const tx = sx(a.arcX), ty = sy(a.arcY), n = 7;
        ctx.moveTo(X, Y);
        for (let i = 1; i < n; i++) {
          const f = i / n;
          ctx.lineTo(X + (tx - X) * f + (Math.random() - 0.5) * 16, Y + (ty - Y) * f + (Math.random() - 0.5) * 16);
        }
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRock(a, t) {
    if (a.kind === 'shape') { drawShape(a, t); return; }
    const col = a.kind === 'ice' ? C.ice : a.kind === 'crystal' ? CRYSTAL : C.white;
    const c = a.cocoon;
    if (!c || c.shake <= 0) { poly(a.x, a.y, a.angle, a.verts, col); return; }
    const k = c.shake, j = 1.5 + k * 5;
    const x = a.x + (Math.random() - 0.5) * j * 2, y = a.y + (Math.random() - 0.5) * j * 2;
    const ang = a.angle + (Math.random() - 0.5) * 0.06 * k;
    poly(x, y, ang, a.verts, col);
    // Cracks glowing with the colour of what's inside, growing out from the middle.
    const n = a.verts.length;
    for (let i = 0; i < n; i += 2) {
      const v = a.verts[i], len = Math.min(1, k * 1.6 - (i / n) * 0.6);
      if (len <= 0) continue;
      const mx = v[0] * 0.45 + Math.sin(i * 7.1) * a.r * 0.12, my = v[1] * 0.45 + Math.cos(i * 5.3) * a.r * 0.12;
      const pts = len < 0.5 ? [[0, 0], [mx * len * 2, my * len * 2]] : [[0, 0], [mx, my], [mx + (v[0] * 0.9 - mx) * (len - 0.5) * 2, my + (v[1] * 0.9 - my) * (len - 0.5) * 2]];
      poly(x, y, ang, pts, c.sp.color, false);
    }
    if (k > 0.6) { // light leaking out
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), a.r * 0.25 * (k - 0.6) * 2.5 * (1 + 0.2 * Math.sin(t * 30)), 0, Math.PI * 2);
      ctx.fillStyle = c.sp.color; glow(c.sp.color); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  // [I] also names the monsters: one name under each creature, or under the middle of a swarm or pack.
  // Not a mimic still pretending to be a rock, not an egg, and not a leviathan (its name is always shown).
  function drawMonsterTags(g) {
    const spots = new Map();
    for (const m of g.monsters) {
      if (m.dead || m.hidden || m.egg > 0 || m.type === 'leviathan') continue;
      const key = m.group || m;
      const s = spots.get(key) || { x: 0, n: 0, low: -Infinity, name: m.name, color: m.color };
      s.x += m.x; s.n++; s.low = Math.max(s.low, m.y + m.r);
      if (m.segments) for (const sg of m.segments) s.low = Math.max(s.low, sg.y + sg.r); // under the whole body
      spots.set(key, s);
    }
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.globalAlpha = 0.8;
    for (const s of spots.values()) {
      const x = s.x / s.n, y = s.low + 8;
      if (Math.abs(x - camX) > W / 2 + 200 || Math.abs(y - camY) > H / 2 + 100) continue;
      ctx.fillStyle = s.color;
      glow(s.color);
      ctx.fillText(s.name.toUpperCase(), sx(x), sy(y));
    }
    ctx.globalAlpha = 1;
  }

  function drawMonster(m) {
    if (m.type === 'kit') { drawKit(m); return; }
    const col = m.flash > 0 ? C.white : m.color, back = m.angle + Math.PI;
    if (m.type === 'mite') {
      const r = m.r;
      poly(m.x, m.y, m.angle, [[r, 0], [0, -r * 0.6], [-r, 0], [0, r * 0.6]], col);
      const k = Math.sin(m.phase * 25) * 3;
      for (let i = 0; i < m.legs; i++) {
        const lx = r * 0.4 - i * r * 0.5;
        poly(m.x, m.y, m.angle, [[lx, -r * 0.5], [lx - 2, -r - 3 - k]], col, false);
        poly(m.x, m.y, m.angle, [[lx, r * 0.5], [lx - 2, r + 3 + k]], col, false);
      }
    } else if (m.type === 'serpent') {
      for (let i = m.segments.length - 1; i >= 0; i--) {
        const sg = m.segments[i];
        circle(sg.x, sg.y, sg.r, col);
        if (m.frills && i % 2 === 0) {
          const prev = i === 0 ? m : m.segments[i - 1], a = Math.atan2(prev.y - sg.y, prev.x - sg.x);
          poly(sg.x, sg.y, a, [[0, -sg.r], [-sg.r * 0.8, -sg.r * 1.8]], col, false);
          poly(sg.x, sg.y, a, [[0, sg.r], [-sg.r * 0.8, sg.r * 1.8]], col, false);
        }
      }
      circle(m.x, m.y, m.r, col);
      const open = 0.25 + Math.abs(Math.sin(m.phase * 6)) * 0.35 + m.biteAnim;
      poly(m.x, m.y, m.angle, [[m.r * 0.6, -m.r * 0.5], [m.r * 1.6, -m.r * open * 2]], col, false);
      poly(m.x, m.y, m.angle, [[m.r * 0.6, m.r * 0.5], [m.r * 1.6, m.r * open * 2]], col, false);
      ctx.fillStyle = col;
      ctx.fillRect(sx(m.x + Math.cos(m.angle) * m.r * 0.3) - 1.5, sy(m.y + Math.sin(m.angle) * m.r * 0.3) - 1.5, 3, 3);
    } else if (m.type === 'jelly') {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const a = -Math.PI / 2 - Math.PI / 2 + (i / 12) * Math.PI;
        const rr = m.r * (1 + 0.08 * Math.sin(m.phase * 3 + i));
        pts.push([Math.cos(a) * rr * 0.8, Math.sin(a) * rr]);
      }
      // The bell faces the way it's drifting, its flat side behind, where the tentacles come out. (It was a quarter
      // turn out, so the tentacles hung off one side: the user spotted it, 2026-12-01.)
      poly(m.x, m.y, m.angle + Math.PI, pts.map(([x, y]) => [y, x]), col);
      for (let i = 0; i < m.tentacles; i++) {
        const off = (i / (m.tentacles - 1) - 0.5) * m.r * 1.4;
        const bx = m.x + Math.cos(back) * m.r * 0.1 - Math.sin(back) * off;
        const by = m.y + Math.sin(back) * m.r * 0.1 + Math.cos(back) * off;
        tentacle(bx, by, back, m.r * 1.8, m.phase + i, col, 6);
      }
      if (m.zapT > 0 && m.zapTo) { // lightning
        ctx.beginPath();
        ctx.moveTo(sx(m.x), sy(m.y));
        for (let i = 1; i <= 6; i++) {
          const t = i / 6;
          ctx.lineTo(sx(m.x + (m.zapTo.x - m.x) * t) + (i < 6 ? (Math.random() - 0.5) * 18 : 0),
                     sy(m.y + (m.zapTo.y - m.y) * t) + (i < 6 ? (Math.random() - 0.5) * 18 : 0));
        }
        ctx.strokeStyle = C.white;
        glow(m.color);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1.6;
      }
    } else { // leviathan
      const pts = [];
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const rr = m.r * (1 + m.lumps * Math.sin(m.phase * 1.5 + i * 0.9) + (Math.cos(a) > 0.6 ? 0.15 : 0));
        pts.push([Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.8]);
      }
      poly(m.x, m.y, m.angle, pts, col);
      for (let i = 0; i < m.tentacles; i++) {
        const off = (i / (m.tentacles - 1) - 0.5) * m.r * 1.2;
        const bx = m.x + Math.cos(back) * m.r * 1.1 - Math.sin(back) * off;
        const by = m.y + Math.sin(back) * m.r * 1.1 + Math.cos(back) * off;
        tentacle(bx, by, back + (i / m.tentacles - 0.5) * 0.6, m.r * 1.6, m.phase * 0.6 + i, col, 14);
      }
      for (let i = 0; i < m.eyes; i++) { // eyes near the front
        const off = (i / Math.max(1, m.eyes - 1) - 0.5) * m.r * 0.8;
        const ex = m.x + Math.cos(m.angle) * m.r * 0.75 - Math.sin(m.angle) * off;
        const ey = m.y + Math.sin(m.angle) * m.r * 0.75 + Math.cos(m.angle) * off;
        circle(ex, ey, 6, col);
        ctx.fillStyle = col;
        ctx.fillRect(sx(ex) - 2, sy(ey) - 2, 4, 4);
      }
      const open = 0.2 + m.biteAnim * 1.5 + Math.abs(Math.sin(m.phase)) * 0.1;
      poly(m.x, m.y, m.angle, [[m.r * 1.2, -m.r * open], [m.r * 0.9, 0], [m.r * 1.2, m.r * open]], col, false);
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = col;
      ctx.fillText(m.name.toUpperCase(), sx(m.x), sy(m.y) - m.r - 26);
    }
    if (m.hp < m.maxHp && m.type !== 'mite') { // damage bar
      const w = Math.min(160, m.r * 2.5), x0 = sx(m.x) - w / 2, y0 = sy(m.y) - m.r - (m.type === 'leviathan' ? 16 : 12);
      ctx.shadowBlur = 0;
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(x0, y0, w, 3);
      ctx.globalAlpha = 1;
      ctx.fillRect(x0, y0, w * Math.max(0, m.hp / m.maxHp), 3);
    }
  }

  // A station-style gun (stations and capital ships): barrel, warning line while it charges, then the shot.
  function drawTurret(wx, wy, tu, t) {
    const gx = sx(wx), gy = sy(wy), c = Math.cos(tu.angle), s = Math.sin(tu.angle);
    const range = N.turretReach ? N.turretReach(tu) : window.SETTINGS.stations.turretRange;
    const rail = tu.kind === 'rail', locks = tu.kind === 'lance' || rail;
    ctx.strokeStyle = tu.color;
    glow(tu.color);
    ctx.lineWidth = rail ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + c * (rail ? 42 : 30), gy + s * (rail ? 42 : 30));
    ctx.stroke();
    if (rail) { // twin rails along the barrel
      ctx.lineWidth = 1.2;
      for (const k of [-5, 5]) { ctx.beginPath(); ctx.moveTo(gx - s * k, gy + c * k); ctx.lineTo(gx + c * 46 - s * k, gy + s * 46 + c * k); ctx.stroke(); }
      ctx.lineWidth = 3;
    }
    ctx.beginPath();
    ctx.arc(gx, gy, rail ? 12 : 9, 0, Math.PI * 2);
    ctx.stroke();
    if (tu.phase === 'charge') {
      const a = locks ? tu.lockAngle : tu.angle;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 40);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(a) * range, gy + Math.sin(a) * range);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (tu.phase === 'fire' || (locks && tu.flash > 0)) {
      const a = tu.phase === 'fire' ? tu.angle : tu.lockAngle;
      ctx.lineWidth = tu.phase === 'fire' ? 5 + Math.random() * 3 : (rail ? 12 : 7) * (tu.flash / 0.25) + 1;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(a) * range, gy + Math.sin(a) * range);
      ctx.stroke();
      ctx.strokeStyle = C.white;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.lineWidth = 1.6;
  }

  // A space station: a slowly turning ring with a hub, spokes and docking arms with blinking lights.
  // One station module: a ring with a hub, spokes and docking arms with blinking lights.
  function drawModule(st, x, y, angle, r, n, arms, t) {
    const col = st.faction.color, outer = [], inner = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      outer.push([Math.cos(a) * r, Math.sin(a) * r]);
      inner.push([Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42]);
    }
    const hullCol = st.flash > 0 ? C.white : col;
    poly(x, y, angle, outer, hullCol);
    poly(x, y, angle, inner, col);
    for (let i = 0; i < n; i += 2) poly(x, y, angle, [inner[i], outer[i]], col, false);
    for (let j = 0; j < arms; j++) {
      const a = (j / arms) * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a);
      poly(x, y, angle, [[c * r, s * r], [c * (r + 18), s * (r + 18)]], col, false);
      poly(x, y, angle, [[c * (r + 18) - s * 7, s * (r + 18) + c * 7], [c * (r + 18) + s * 7, s * (r + 18) - c * 7]], col, false);
      if (Math.floor(t * 2 + j) % 2 === 0) {
        const ang = angle + a, lx = sx(x) + Math.cos(ang) * (r + 18), ly = sy(y) + Math.sin(ang) * (r + 18);
        ctx.fillStyle = N.stationHostile(st) ? C.red : C.green;
        glow(ctx.fillStyle);
        ctx.fillRect(lx - 2, ly - 2, 4, 4);
      }
    }
  }

  // A bridge between two modules: two parallel girders with cross-braces.
  function drawBridge(st, a, b, w) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy * w, py = ux * w;
    const x0 = a.x + ux * a.r * 0.9, y0 = a.y + uy * a.r * 0.9, x1 = b.x - ux * b.r * 0.9, y1 = b.y - uy * b.r * 0.9;
    ctx.strokeStyle = st.faction.color; glow(st.faction.color); ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx(x0 + px), sy(y0 + py)); ctx.lineTo(sx(x1 + px), sy(y1 + py));
    ctx.moveTo(sx(x0 - px), sy(y0 - py)); ctx.lineTo(sx(x1 - px), sy(y1 - py));
    const segs = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
    for (let i = 0; i <= segs; i++) { // the braces zig-zag between the girders
      const k = i / segs, mx = x0 + (x1 - x0) * k, my = y0 + (y1 - y0) * k, sgn = i % 2 ? 1 : -1;
      if (i < segs) { const k2 = (i + 1) / segs; ctx.moveTo(sx(mx + px * sgn), sy(my + py * sgn)); ctx.lineTo(sx(x0 + (x1 - x0) * k2 - px * sgn), sy(y0 + (y1 - y0) * k2 - py * sgn)); }
    }
    ctx.stroke();
  }

  function drawStation(st, t) {
    const col = st.faction.color;
    let r = st.r;
    if (!st.parts) drawModule(st, st.x, st.y, st.angle, st.r, st.sides, st.arms, t);
    else { // a complex: the structure between the modules first, then the modules, then their guns
      const parts = N.stationParts(st), n = parts.length;
      if (n === 5) { // the great ring: two rails all the way round, through every module
        const R = Math.hypot(st.parts[0].lx, st.parts[0].ly);
        ctx.strokeStyle = st.flash > 0 ? C.white : col; glow(col); ctx.lineWidth = 1.6;
        for (const rr of [R - 14, R + 14]) { ctx.beginPath(); ctx.arc(sx(st.x), sy(st.y), rr, 0, Math.PI * 2); ctx.stroke(); }
        ctx.lineWidth = 1;
        for (let i = 0; i < 40; i++) { // ribs
          const a = st.angle + i / 40 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          ctx.beginPath(); ctx.moveTo(sx(st.x) + c * (R - 14), sy(st.y) + s * (R - 14)); ctx.lineTo(sx(st.x) + c * (R + 14), sy(st.y) + s * (R + 14)); ctx.stroke();
        }
        // and a beacon at the heart of it
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2);
        ctx.beginPath(); ctx.arc(sx(st.x), sy(st.y), 6, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (n === 4) for (let i = 1; i < 4; i++) drawBridge(st, parts[0], parts[i], 9); // spokes from the hub
      else for (let i = 0; i < n; i++) if (n > 2 || i === 0) drawBridge(st, parts[i], parts[(i + 1) % n], 9); // side by side, or a triangle
      parts.forEach((p, i) => drawModule(st, p.x, p.y, st.angle + (p.p.rot || 0), p.r, p.p.sides, p.p.arms, t));
      r = st.r - 40;
    }
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col;
    glow(col);
    ctx.fillText(st.name.toUpperCase(), sx(st.x), sy(st.y) + r + 34);
    if (st.mounts) for (const m of st.mounts) drawTurret(m.x, m.y, m.turret, t);
    else drawTurret(st.x, st.y, st.turret, t);
    const gx = sx(st.x), gy = sy(st.y);
    ctx.lineWidth = 1.6;
    if (st.hp < st.maxHp) { // station damage bar
      const w = 120, x0 = gx - w / 2, y0 = gy + r + 44;
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(x0, y0, w, 3);
      ctx.globalAlpha = 1;
      ctx.fillRect(x0, y0, w * Math.max(0, st.hp / st.maxHp), 3);
    }
    if (N.stationAngry(window.NWH.debug.game, st)) {
      ctx.fillStyle = C.red;
      glow(C.red);
      ctx.fillText('HOSTILE', sx(st.x), sy(st.y) + r + 56);
    }
  }

  // A station's tractor beam drawing you in: a flickering line from the arm to your ship, and a word up top.
  function drawTractor(g, t) {
    const d = g.docking, s = g.ship;
    if (d.tipX !== undefined) {
      ctx.save();
      ctx.strokeStyle = C.green; glow(C.green); ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 40;
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 20);
      ctx.beginPath(); ctx.moveTo(sx(d.tipX), sy(d.tipY)); ctx.lineTo(sx(s.x), sy(s.y)); ctx.stroke();
      ctx.restore();
    }
    prompt(`TRACTOR BEAM: DOCKING WITH THE ${d.st.name.toUpperCase()}   (any thruster to break away)`, C.green);
  }

  // Alongside a crippled capital ship, or a derelict one.
  function drawCapitalPrompt(g) {
    if (g.boardOffer) prompt(`BOARD THE ${g.boardOffer.name.toUpperCase()}?   [Y] TAKE HER`, C.gold);
    else if (g.hulkOffer) prompt(`THE ${g.hulkOffer.name.toUpperCase()} IS DEAD IN SPACE.   [Y] TRY TO RESTART HER REACTOR`, C.gold);
  }

  function prompt(text, color) {
    ctx.font = `16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 40, x = W / 2, y = 90;
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x - w / 2, y - 18, w, 36);
    ctx.strokeStyle = color;
    ctx.strokeRect(x - w / 2, y - 18, w, 36);
    ctx.fillStyle = color;
    glow(ctx.fillStyle);
    ctx.fillText(text, x, y);
  }

  // The hail screen: a word from the captain and what they offer.
  function drawHail(g) {
    const h = g.hail, e = h.ship, f = e.faction, att = N.attitude(f);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(0, 0, W, H);
    const lines = [];
    const L = (text, color, size) => lines.push([text, color || C.green, size || 16]);
    L(`═══  HAILING THE ${e.name.toUpperCase()}  ═══`, e.color, 22);
    L(`the ${f.name}  -  ${N.ACTIVITY_LABEL(f.activity).toLowerCase()}  -  ${att.word.toLowerCase()}`, C.dim, 15);
    L('');
    L(`"${h.line}"`, C.white, 17);
    L('');
    L('[T]  Trade with them', C.green);
    if (e.offerWing) {
      L(`"Tell you what: for ${e.wingPrice} credits we'll fly with you for ${e.wingMinutes} minutes."`, C.gold, 16);
      L(`[W]  Hire them as your wingman (${e.wingPrice} credits)    you have ${Math.floor(g.ship.credits)}`, C.gold);
    }
    L('[ESC]  Close the channel', C.dim);
    L('');
    L(h.msg ? '> ' + h.msg : '', C.green);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lh = 28, top = H / 2 - (lines.length * lh) / 2;
    lines.forEach(([text, color, size], i) => {
      ctx.font = `${size}px ${FONT}`;
      ctx.fillStyle = color;
      glow(color);
      ctx.fillText(text, W / 2, top + i * lh + lh / 2);
    });
  }

  // The credit line, on the title and death screens.
  const CREDIT = ['A game by M. Stephen Joy', 'with assistance from Claude by Anthropic']; // two lines, one under the other

  // One player or two (a tail gunner on a controller), for the title and death screens.
  // On the title screen it's one of the options (sel: picked with Up / Down, changed with Left / Right).
  // No hints: two players without a controller is a secret worth finding.
  function crewLine(sel) {
    const pad = !!N.gunnerPad(), menu = sel !== undefined;
    const two = N.crew.two;
    const text = two ? `CREW: 2 PLAYERS${pad ? '' : '  (plug in a controller and press A)'}` : 'CREW: 1 PLAYER';
    const color = two ? '#66e0ff' : sel ? C.green : C.dim;
    return [menu ? pick(text, sel, two, !two) : text, color, 14];
  }
  // A title-screen option line: arrows on the one that's picked, showing which way it can change.
  function pick(text, sel, canLeft, canRight) {
    return sel ? `${canLeft ? '◄' : ' '}  ${text}  ${canRight ? '►' : ' '}` : `   ${text}   `;
  }

  // The music switch, for the title and death screens. Browsers stay silent until the first click or key press.
  function musicLine() {
    if (!(window.SETTINGS.sound.music > 0)) return '';
    if (N.music.enabled && !N.audio.ctx) return ['♪  click anywhere for sound    [O] music off', C.dim, 14];
    return [`♪  music: ${N.music.enabled ? 'ON' : 'OFF'}    [O]`, N.music.enabled ? C.green : C.dim, 14];
  }

  // The cargo screen (J): what's in the hold, and keys to dump it. The game waits while it's open.
  function drawCargo(g) {
    const s = g.ship, T = N.trade, S = window.SETTINGS;
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, W, H);
    const lines = [];
    const L = (text, color, size) => lines.push([text, color || C.green, size || 15]);
    const used = N.holdUsed(s), cap = N.holdCapacity(s);
    L('═══  CARGO HOLD  ═══', C.green, 22);
    L('move supplies into the ship, dump what you don\'t want, and choose which weapons are mounted', C.dim);
    L('');
    L(`${Math.floor(used)} / ${Math.floor(cap)} tons`, used >= cap - 0.5 ? C.amber : C.green, 17);
    L('');
    const toShip = g.cargoMode === 'ship';
    L(toShip ? '[T]  ITEM KEYS:  MOVE TO SHIP   (press T to switch to dumping)' : '[T]  ITEM KEYS:  DUMP   (press T to switch to moving supplies into the ship)',
      toShip ? C.green : C.amber, 16);
    L('');
    const pad = (v, n) => String(v).padStart(n);
    L(`${'KEY'.padEnd(5)}${'ITEM'.padEnd(18)} ${pad('IN HOLD', 7)}   ${pad('TONS', 6)}   ${'SHIP'.padEnd(9)}`, C.dim); // (same widths as the rows)
    for (const gd of T.GOODS) {
      const key = gd.key.replace('Key', '').replace('Digit', '');
      const have = Math.floor(s.hold[gd.id] || 0), tons = have * S.cargo.tons[gd.id];
      // SHIP: the gauge now (fuel, rations, water), or for ammo the rounds in your guns
      const ship = ['fuel', 'food', 'water'].includes(gd.id) ? `${Math.floor(s[gd.id])}/${N.maxOf(s, gd.id)}`
        : gd.id === 'ammo' ? (s.weapons.some((w) => !w.energy && !w.starter) ? s.weapons.filter((w) => !w.energy && !w.starter).map((w) => 'x' + w.rounds).join(' ') : '-') : '';
      L(`[${key}]  ${gd.label.padEnd(18)} ${pad(have, 7)}   ${pad(Math.round(tons), 6)}   ${ship.padEnd(9)}`, have ? N.KIND[gd.id].color : C.dim);
    }
    L('');
    // Weapons: what's on the hard points, and what's riding in the hold. Up/Down picks, Enter mounts / takes off.
    const rows = N.cargoRows(s), hp = N.hardpoints(s), sel = Math.max(0, Math.min(rows.length - 1, g.cargoSel || 0));
    L('');
    L(`HARD POINTS: ${s.weapons.length - 1 + (s.tractorBeam ? 1 : 0)} of ${N.hardpointsAll(s)} in use   (one for every ${S.weapons.hardpointTons} tons of hold; the Pulse Blaster is always fitted)`, C.gold, 15);
    if (s.tractorBeam) L('      Tractor beam (uses a hard point)', S.tractorBeam.color, 15);
    const wline = (r, k) => {
      const w = r.w, ammo = w.energy ? `${w.pulseCost}P` : `x${w.rounds}`;
      const per = w.energy ? '' : `  ${+N.ammoPerRound(w).toFixed(1)} ammo/round`;
      const text = `${k === sel ? '>' : ' '} ${r.mounted ? `[${r.i + 1}]` : '   '} ${w.name.padEnd(30).slice(0, 30)} ${String(Math.round(w.damage)).padStart(3)} dmg  ${ammo.padStart(5)}${per}`;
      L(text, k === sel ? (w.look ? w.look.color : C.violet) : r.mounted ? C.white : C.dim, 15);
    };
    rows.forEach((r, k) => { if (r.mounted) wline(r, k); });
    if (s.weapons.length - 1 < hp) L(`     ${hp - (s.weapons.length - 1)} free hard point${hp - (s.weapons.length - 1) > 1 ? 's' : ''}`, C.dim, 14);
    const held = rows.filter((r) => !r.mounted);
    if (held.length) {
      L(`IN THE HOLD (${S.weapons.tonsInHold} tons each; a station will buy them: Z)`, C.gold, 15);
      rows.forEach((r, k) => { if (!r.mounted) wline(r, k); });
    }
    if (rows.length) {
      L('Up / Down: pick a weapon    ENTER: mount it, or take it off into the hold    X: dump it', C.dim, 14);
      L(`L: load it from the ammo in the hold (you have ${Math.floor(s.hold.ammo || 0)} ammo; stronger guns take more a round)`, N.KIND.ammo.color, 14);
    }
    L('');
    const perFuel = +(1 / S.cargo.crackFuelPerWater).toFixed(1); // how much water makes one fuel
    L(`[C]  CRACK WATER INTO FUEL: ${perFuel} water makes 1 fuel`, N.KIND.fuel.color, 15);
    L(`     ${S.trade.lotSize} water at a time, from the hold first, then your drinking water`, C.dim, 14);
    L(`     SHIFT+[C] cracks all the water in the hold (never the drinking water)`, C.dim, 14);
    L('');
    L(toShip ? '[key] move it into the ship (as much as fits; ammo loads your guns)    [J] or [ESC] close'
      : `[key] dump ${S.trade.lotSize}    SHIFT+[key] dump it all    [J] or [ESC] close`, C.dim, 14);
    if (!toShip) L(`You can scoop it up again after ${S.cargo.jettisonGrabDelay} seconds, if you change your mind.`, C.dim, 14);
    L('');
    L(g.cargoMsg ? '> ' + g.cargoMsg : '', C.green, 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const k = Math.min(1, (H - 16) / (lines.length * 24));
    const lh = 24 * k, top = H / 2 - (lines.length * lh) / 2;
    lines.forEach(([text, color, size], i) => {
      let fs = Math.max(9, Math.round(size * k));
      ctx.font = `${fs}px ${FONT}`;
      const tw = ctx.measureText(text).width;
      if (tw > W - 20) { fs = Math.max(8, Math.floor(fs * (W - 20) / tw)); ctx.font = `${fs}px ${FONT}`; } // a long line: smaller
      ctx.fillStyle = color;
      glow(color);
      ctx.fillText(text, W / 2, top + i * lh + lh / 2);
    });
  }

  // The trade screen while docked.
  function drawTrade(g) {
    const s = g.ship, st = g.docked, T = N.trade, S = window.SETTINGS;
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, W, H);
    const buying = g.tradeMode === 'buy';
    const lines = [];
    const L = (text, color, size) => lines.push([text, color || C.green, size || 15]);
    L(`═══  THE ${st.name.toUpperCase()}  ═══`, st.faction.color, 22);
    L(st.isShip ? `a ship of the ${st.faction.name}  -  they have ${Math.floor(st.credits)} credits to spend` : `run by the ${st.faction.name}`, C.dim);
    L('');
    L(`CREDITS: ${Math.floor(s.credits).toLocaleString()}        ${buying ? 'BUYING' : 'SELLING'}   ([B] to switch to ${buying ? 'selling' : 'buying'})`,
      buying ? C.amber : C.gold, 16);
    L('');
    if (st.offer && !g.mission) { // a job on offer
      L('A JOB', C.gold, 17);
      N.jobPitch(st.offer).forEach((t) => L(t, t.startsWith('"') ? C.white : C.dim, 15)); // what they say, then what they know
      L('[Y] take the job    [X] turn it down', C.gold, 15);
      L('');
    } else if (g.mission && g.mission.station === st) {
      L(`YOUR JOB FOR THEM: ${N.missions.line(g)}`, C.gold, 15);
      L('');
    }
    const pad = (v, n) => String(v).padStart(n);
    if (g.tradePage === 'upgrades') {
      L(`UPGRADE MODULES: this station pays ${T.upgradePrice(st)} each and sells for ${T.upgradePrice(st, true)} each`, C.gold, 16);
      // (Each line is centred on its own: the heading uses the same column widths as the rows, so they line up.)
      L(`${'KEY'.padEnd(5)}${'MODULE'.padEnd(21)}${'YOU HAVE'.padStart(8)}   ${'FOR SALE'.padStart(8)}     ${'EFFECT NOW'}`.padEnd(80), C.dim);
      T.UP_ORDER.forEach((k, i) => {
        const U = N.UPGRADES[k], n = s.up[k] || 0;
        const stock = k === 'cargo' ? (n >= S.cargo.maxExpansions ? 'max' : 'yes') : st.stock[k] || 0; // every station expands holds
        const forSale = stock === 'yes' || stock > 0;
        // Gold: what this screen can do for you right now (buying: it's for sale; selling: you have one). White: you have
        // some but there's none to buy. Dim: neither. (The user misread a gold row as "for sale" when it was "you have".)
        const col = buying ? (forSale ? C.gold : n ? C.white : C.dim) : (n ? C.gold : C.dim);
        L(`${`[${i + 1}]`.padEnd(5)}${U.name.padEnd(21)}${pad(n || '-', 8)}   ${pad(stock || 'none', 8)}     ${n ? U.effect + ' ' + N.upPercent(s, k) : '-'}`.padEnd(80), col);
      });
    } else {
      L(`${'KEY'.padEnd(5)}${'ITEM'.padEnd(17)} ${pad('GAUGE', 5)}  ${pad('HOLD', 6)}  ${pad('SELL FOR', 9)}  ${pad('BUY FOR', 8)}${st.goods || st.earths ? pad('THEY HAVE', 12) : ' '.repeat(12)}${st.demand ? ' '.repeat(12) : ''}`, C.dim); // (same widths as the rows)
      // An arrow after a rare earth's price once your trading has moved it (down from selling, up from buying).
      const full = (id) => !!(st.earths && N.KIND[id].element && st.earths[id] >= S.trade.earthMax); // their hold's full of it
      const mv = (id) => { const m = st.market && N.KIND[id].element ? st.market[id] : 1; return m < 0.995 ? '↓' : m > 1.005 ? '↑' : ' '; };
      for (const gd of T.GOODS) {
        const key = gd.key.replace('Key', '').replace('Digit', '');
        const gauge = ['fuel', 'food', 'water'].includes(gd.id) ? Math.floor(s[gd.id]) : '-';
        const hold = Math.floor(s.hold[gd.id] || 0);
        L(`[${key}]  ${gd.label.padEnd(17)} ${pad(gauge, 5)}  ${pad(hold, 6)}  ${pad(T.demandOf(st, gd.id) === 'refused' || full(gd.id) ? '-' : T.price(st, gd.id, false) + mv(gd.id), 9)}  ${pad(T.price(st, gd.id, true) + mv(gd.id), 8)}${st.goods ? pad(st.goods[gd.id] || '-', 12) : st.earths ? pad(N.KIND[gd.id].element ? st.earths[gd.id] : '-', 12) : '            '}${st.demand ? (full(gd.id) ? '  HOLD FULL ' : ({ wanted: '  WANTED    ', low: '  LOW DEMAND', refused: '  NOT WANTED' })[T.demandOf(st, gd.id)] || '            ') : ''}`, // (padded so the rows stay lined up)
          N.KIND[gd.id].color);
      }
      if (st.short) L(N.shortNote(st), C.amber, 14);
      const wanted = st.demand ? Object.keys(st.demand).filter((k) => st.demand[k] === 'wanted') : [];
      if (wanted.length) L(`WANTED: ${wanted.map((k) => N.KIND[k].label).join(', ')}. They're short and paying well.`, C.gold, 15);
      if (st.isShip && st.tether) {
        const TT = S.tether;
        L('');
        L(`[S]  TETHER SHIP FOR SALE: THE ${st.tether.name.toUpperCase()}   ${st.tether.price.toLocaleString()} credits`, C.gold, 16);
        L(`"Hooks on behind you. Fires with you. Adds ${TT.hold} tons of hold."   you tow ${(s.tow || []).length} of ${TT.max}`, C.white, 14);
      }
      if (st.isShip && st.novas && st.novas.n > 0) {
        L('');
        L(`[V]  NOVA FIELD: ${st.novas.n} for sale   ${st.novas.price.toLocaleString()} credits each   you have ${s.novas || 0}`, '#ffe680', 16);
        L('"Light it and nothing can touch you. For a while, anyway."', C.white, 14);
      }
      if (st.drones && st.drones.n > 0) { // drones: one kind per shop
        const D = S.drones.types[st.drones.type], have = Object.values(N.dronesAll(s)).reduce((a, b) => a + b, 0);
        L('');
        L(`[D]  ${D.name.toUpperCase()}: ${st.drones.n} for sale   ${N.dronePrice(st, st.drones.type).toLocaleString()} credits each   your bay ${have} of ${S.drones.max}`, D.color, 16);
        L(`"${D.pitch}"`, C.white, 14);
      }
    }
    if (g.tradePage === 'upgrades') {
      if (st.refit) {
        const R = N.REFITS[st.refit];
        L(`[8]  ${R.name}: Pulse Blaster fires ${R.label} (${R.angles.length}x pulse)    ${T.refitPrice(st, st.refit)} credits`, '#7df9ff', 15);
      } else L('[8]  No Pulse Blaster refits for sale here.', C.dim, 15);
      if (s.twinPulse) L('[9]  Twin Pulse: fitted (every Pulse Blaster shot fires twice)', '#66e0ff', 15);
      else if (st.twinPulse) L(`[9]  Twin Pulse: every Pulse Blaster shot fires twice, for ${Math.round((S.twinPulse.costMul - 1) * 100)}% more energy    ${T.twinPrice(st).toLocaleString()} credits`, '#66e0ff', 15);
      if (s.tractorBeam) L('[0]  Tractor beam: fitted (T in flight)', S.tractorBeam.color, 15);
      else if (st.tractorBeam) L(`[0]  Tractor beam: lock on to things and pull them in (uses a hard point)    ${N.beamPrice(st).toLocaleString()} credits`, S.tractorBeam.color, 15);
      if (s.weaponMount) L('[M]  Weapon Mount: fitted (one extra hard point)', '#c8a2ff', 15);
      else if (st.weaponMount) L(`[M]  Weapon Mount: one more hard point (one per ship)    ${T.mountPrice(st).toLocaleString()} credits`, '#c8a2ff', 15);
      if (s.generator) L('[P]  Generator: fitted (Pulse refills faster)', '#66e0ff', 15);
      else if (st.generator) L(`[P]  Generator: your Pulse cells refill ${S.generator.pulseMul} times as fast    ${T.generatorPrice(st).toLocaleString()} credits`, '#66e0ff', 15);
      if (s.repairDroid) L('[R]  Repair Droid: aboard (the hull mends faster, up to half)', '#9dffb0', 15);
      else if (st.repairDroid) L(`[R]  Repair Droid: your hull mends itself ${S.repairDroid.repairMul} times as fast (up to half)    ${T.droidPrice(st).toLocaleString()} credits`, '#9dffb0', 15);
      L('');
    }
    if (!st.isShip && s.weapons.length > 1) { // installed weapons: sold off the hard point, after an "are you sure?"
      L(`[I]  SELL AN INSTALLED WEAPON   ${s.weapons.slice(1).map((w, i) => `${i + 2}: ${w.name} ${T.weaponSellPrice(st, w).toLocaleString()}`).join('   ')}`.slice(0, 110), '#c8a2ff', 15);
      L('');
    }
    if (!st.isShip && s.stowed && s.stowed.length) { // weapons in the hold: a station will take them off your hands
      const w = s.stowed[0], n = s.stowed.length;
      L(`[Z]  SELL A WEAPON FROM YOUR HOLD: THE ${w.name.toUpperCase()}   ${T.weaponSellPrice(st, w).toLocaleString()} credits` + (n > 1 ? `   (SHIFT+Z: all ${n})` : ''), '#c8a2ff', 15);
      L('');
    }
    if (!st.isShip) {
      const towNeed = N.tetherRepairNeed(s);
      L(`[H]  Hull repair        ${pad(Math.floor(s.hull) + '/' + N.maxOf(s, 'hull'), 7)}${towNeed ? `  +${towNeed} tow` : '         '}    ${pad(T.repairCost(st) + ' per point', 19)}`, C.white);
      L('');
      const nBroken = Object.values(s.broken).filter(Boolean).length;
      L(`[T]  Thruster repair    ${nBroken ? nBroken + ' knocked out' : 'all working'}            ${pad(T.thrusterCost(st) + ' each', 19)}`, nBroken ? C.red : C.white);
      if (T.autoRepairOffered(st, s)) {
        L('');
        L(`[G]  Autocannon repair  ${Math.round(N.autoWear(s) * 100)}% damaged            ${T.autoRepairPrice(st, s).toLocaleString()} credits`, C.amber);
      } else if (T.autoOffered(st, s, g)) { // only a ship with turrets ever sees this
        const nG = N.capitalGuns(s).length, has = N.autoTurrets(s);
        L('');
        L(`[G]  AUTOCANNON${nG > 1 ? ` (one turret; ${has} of ${nG} fitted)` : ''}   ${T.autoPrice(st, s).toLocaleString()} credits`, C.amber, 16);
        L('"Shoots whatever\'s closest. Doesn\'t ask first."', C.white, 14);
      }
      const o = st.shipForSale;
      if (o) {
        L('');
        L(`[S]  SHIP FOR SALE: THE ${o.name.toUpperCase()}   ${T.shipPrice(st).toLocaleString()} credits and your ship`, C.gold, 16);
        L(`"${N.offerPitch(s, o)}"`, C.white, 14);
        L(N.offerLines(s, o).join('   '), C.gold, 14);
      }
      const cap = st.capitalForSale;
      if (cap) {
        L('');
        L(`[S]  CAPITAL SHIP FOR SALE: THE ${cap.design.name.toUpperCase()}   ${cap.price.toLocaleString()} credits and your ship`, C.gold, 17);
        L('"She takes two to crew: one at the helm, one on the guns."', C.white, 14);
      }
    }
    const sellingMods = !buying && g.tradePage === 'upgrades' && !st.isShip;
    for (const k in N.MODULES) {
      const D = N.MODULES[k], fitted = N.modulesFitted(s).includes(k);
      if (sellingMods && fitted) {
        L('');
        L(`[${D.letter}]  Sell your ${N.moduleName(s, k)}   ${N.moduleSellPrice(st, k).toLocaleString()} credits`, D.color, 15);
      } else if (N.moduleOffered(st, s, k)) {
        const el = k === 'refinery' ? st.modules.refinery : null, nm = el ? N.KIND[el].label.toLowerCase() : '';
        if (el && s.refinery === el) continue; // you have that one already
        L('');
        L(`[${D.letter}]  ${el ? N.KIND[el].label + ' REFINERY' : 'NANITE HULL REPAIR'}   ${N.modulePrice(st, k).toLocaleString()} credits${el && s.refinery ? `   (replaces your ${N.KIND[s.refinery].label.toLowerCase()} one)` : ''}`, D.color, 16);
        L(el ? `"Running low on fuel? It cooks ${nm} from your hold into fuel. One unit, ${S.modules.refinery.fuelPer[el]} fuel."`
          : '"They patch you up while you fight. Most of the way."', C.white, 14);
      }
    }
    L('');
    if (g.tradePage === 'upgrades') L(`[1-7] ${buying ? 'buy' : 'sell'} one module    [B] switch to ${buying ? 'selling' : 'buying'}    [U] back to goods    [H] repair hull    [T] fix thrusters    [ESC] undock`, C.dim, 14);
    else if (st.isShip) L(`[key] ${buying ? 'buy' : 'sell'} ${S.trade.lotSize}    SHIFT+[key] ${buying ? 'buy as much as you can' : 'sell all'}    [B] switch to ${buying ? 'selling' : 'buying'}    [ESC] done`, C.dim, 14);
    else L(`[key] ${buying ? 'buy' : 'sell'} ${S.trade.lotSize}    SHIFT+[key] ${buying ? 'buy as much as you can' : 'sell all'}    [U] upgrades (buy and sell)    [H] repair hull    [T] fix thrusters    [ESC] undock`, C.dim, 14);
    L('');
    L(g.tradeMsg ? '> ' + g.tradeMsg : '', C.green, 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const k = Math.min(1, (H - 16) / (lines.length * 24), W / 980); // a small window: shrink it all to fit
    const lh = 24 * k, top = H / 2 - (lines.length * lh) / 2;
    lines.forEach(([text, color, size], i) => {
      let fs = Math.max(9, Math.round(size * k));
      ctx.font = `${fs}px ${FONT}`;
      const tw = ctx.measureText(text).width;
      if (tw > W - 20) { fs = Math.max(8, Math.floor(fs * (W - 20) / tw)); ctx.font = `${fs}px ${FONT}`; } // a long line: smaller
      ctx.fillStyle = color;
      glow(color);
      ctx.fillText(text, W / 2, top + i * lh + lh / 2);
    });
  }

  // The ship's log: every message of the run, newest at the bottom, scrollable.
  // Every key in the game, on one page (K on the pause screen).
  function drawKeys() {
    const mouse = N.input.mouseAim;
    const sideWords = window.SETTINGS.controls.swapSideThrusters ? 'fire the side thruster on that side' : 'slide sideways';
    const left = [
      ['FLYING  (' + (mouse ? 'mouse aim: the ship points at your mouse' : 'keyboard aim') + ')'],
      ['W / Up', 'main engine'],
      ['S / Down', 'brake'],
      mouse ? ['A / D', sideWords] : ['A / D', 'turn'],
      ['Left/Right, Q/E', sideWords],
      ['M', 'switch to ' + (mouse ? 'keyboard' : 'mouse') + ' aim'],
      [],
      ['FIGHTING'],
      [mouse ? 'Space / click' : 'Space', 'fire'],
      ['1 - 9', 'pick a weapon'],
      ['F', 'force field on / off (burns extra fuel)'],
      ['C', 'cut tether ships loose / hook one back on'],
      ['Right-click', 'paint a target; again to fire a missile'],
      ['X', 'next kind of missile'],
      ['T', 'right-click works the tractor beam instead'],
      ['V', 'Nova Field on / off (off saves what\'s left)'],
      ['G', 'autocannon on / off'], // the one clue that it exists (the user's call)
      ['I', 'names under ships and monsters on / off'],
      ['R', 'drones: send them out / call them home'],
      ['B', 'long-range sensors: a quick heading to a station'],
      [],
      ['TRAVEL'],
      ['0', 'warp: spools up, then jumps you far away'],
      ['SHIFT + K', 'self-destruct (10 s countdown; K stops it)'],
      [],
      ['ANY TIME'],
      ['P / Esc', 'pause'],
      ['L', "ship's log"],
      ['', 'scroll: arrows, Page Up/Down, wheel'],
      ['J', 'cargo hold: move supplies into the ship, or dump (T),'],
      ['', 'crack water (C),'],
      ['', 'choose your mounted weapons (Up/Down, Enter),'],
      ['', 'load a gun from the ammo in the hold (L)'],
      ['F11', 'full screen'],
    ];
    const right = [
      ['OTHER SHIPS'],
      ['H', 'hail the nearest ship'],
      ['', 'then: T trade, W ask them to join you,'],
      ['', '      H or Esc to close'],
      [],
      ['STATIONS'],
      ['', 'docking: fly slowly up to a docking arm'],
      [],
      ['DOCKED'],
      ['B', 'switch between buying and selling'],
      ['F  R  W  A', 'fuel, rations, water, ammo'],
      ['1 - 4', 'rare earths (Ce, Nd, Dy, Tb)'],
      ['Shift + key', 'buy or sell all of it at once'],
      ['U', 'upgrades (1-7 modules, 8 refit, 9 Twin Pulse,'],
      ['', '0 tractor beam, M Weapon Mount, P Generator,'],
      ['', 'R Repair Droid)'],
      ['H', 'repair hull (Shift: all of it)'],
      ['T', 'fix knocked-out thrusters'],
      ['S twice', 'buy the ship for sale (when there is one)'],
      ['O', 'music on / off (it plays while you\'re docked)'],
      ['D', 'buy a drone (when they sell them)'],
      ['Z', 'sell a weapon from your hold (SHIFT: all)'],
      ['I', 'sell an installed weapon (asks first)'],
      ['Y / X', 'take or turn down a job they offer'],
      ['Esc', 'undock'],
      [],
      ['TITLE SCREEN'],
      ['Enter', 'launch, or continue your saved ship'],
      ['N twice', 'abandon your saved ship'],
      ['H', 'high scores (Enter on a ship reads its log)'],
    ];
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.9)';
    ctx.fillRect(0, 0, W, H);
    const rows = Math.max(left.length, right.length);
    const fs = Math.max(11, Math.min(16, Math.floor((H - 150) / rows / 1.45), Math.floor(W / 71)));
    const lh = Math.round(fs * 1.45), cw = fs * 0.55; // monospace character width
    const keyW = 19 * cw, colW = keyW + 41 * cw, gap = 4 * cw;
    const x0 = Math.max(10, W / 2 - colW - gap / 2), x1 = x0 + colW + gap;
    const top = Math.max(70, H / 2 - (rows * lh) / 2 + 10);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${fs + 6}px ${FONT}`;
    ctx.fillStyle = C.green; glow(C.green);
    ctx.fillText('═══  KEYBOARD SHORTCUTS  ═══', W / 2, top - lh * 1.8);
    ctx.textAlign = 'left';
    const column = (list, x) => list.forEach((row, i) => {
      const y = top + i * lh;
      ctx.font = `${fs}px ${FONT}`;
      if (row.length === 1) { // a heading
        ctx.fillStyle = C.gold; glow(C.gold);
        ctx.fillText(row[0], x, y);
      } else if (row.length === 2) {
        ctx.fillStyle = C.white; glow(C.white);
        ctx.fillText(row[0], x + cw * 2, y);
        ctx.fillStyle = C.green; glow(C.green);
        ctx.fillText(row[1], x + keyW, y);
      }
    });
    column(left, x0);
    column(right, x1);
    ctx.textAlign = 'center';
    ctx.font = `${fs}px ${FONT}`;
    ctx.fillStyle = C.dim; glow(C.dim);
    ctx.fillText('[K] or [Esc] back to the pause screen    [P] resume', W / 2, top + rows * lh + lh);
  }

  function drawLog(g, scroll) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = C.green;
    glow(C.green);
    ctx.fillText(`═══  SHIP'S LOG: THE ${g.ship.design.name.toUpperCase()}  ═══`, W / 2, 50);
    const lh = 20, page = Math.max(5, Math.floor((H - 190) / lh));
    const end = g.log.length - scroll, start = Math.max(0, end - page);
    ctx.textAlign = 'left';
    ctx.font = `14px ${FONT}`;
    const x0 = Math.max(20, W / 2 - 480);
    if (!g.log.length) { ctx.fillStyle = C.dim; ctx.fillText('Nothing logged yet.', x0, 110); }
    for (let i = start; i < end; i++) {
      const m = g.log[i], y = 100 + (i - start) * lh;
      ctx.fillStyle = C.dim;
      ctx.shadowBlur = 0;
      ctx.fillText(`[${N.fmtTime(m.t)}]`, x0, y);
      ctx.fillStyle = m.color;
      glow(m.color);
      ctx.fillText(m.text, x0 + 110, y);
    }
    ctx.textAlign = 'center';
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = C.dim;
    ctx.shadowBlur = 0;
    const where = g.log.length > page ? `   (showing ${start + 1}-${end} of ${g.log.length})` : '';
    ctx.fillText(`Up / Down or mouse wheel: scroll    Page Up / Page Down    Home: oldest    End: newest    [L] or [ESC] close${where}`, W / 2, H - 40);
  }

  // A big moment flashes near the top of the screen for a few seconds.
  // Self-destruct: a big red count in the middle of the screen, pulsing each second.
  function drawSelfDestruct(g) {
    const n = Math.ceil(g.selfDestruct), f = g.selfDestruct - Math.floor(g.selfDestruct);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.red; glow(C.red);
    ctx.globalAlpha = 0.5 + 0.5 * f;
    ctx.font = `bold ${Math.round(70 + 30 * f)}px ${FONT}`;
    ctx.fillText(String(n), W / 2, H / 2 - 120);
    ctx.globalAlpha = 1;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('SELF-DESTRUCT   -   PRESS K TO STOP', W / 2, H / 2 - 60);
    ctx.restore();
  }

  function drawBanner(g) {
    const b = g.banner, T = window.SETTINGS.messages.bannerSeconds;
    if (!b || b.age > T) return;
    const a = Math.min(1, b.age * 4, (T - b.age) * 1.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 18px ${FONT}`;
    let text = b.text;
    while (ctx.measureText(text).width > W - 60 && text.length > 20) text = text.slice(0, -4) + '…';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 0;
    const w = ctx.measureText(text).width + 40;
    ctx.fillRect(W / 2 - w / 2, 120, w, 34);
    ctx.fillStyle = b.color;
    glow(b.color);
    ctx.fillText(text, W / 2, 137);
    ctx.restore();
  }

  function box(lines, color = C.green) {
    ctx.font = `18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const k = Math.min(1, (H - 20) / (lines.length * 28)); // a long screen shrinks to fit a small window
    const lh = 28 * k;
    const top = H / 2 - (lines.length * lh) / 2;
    lines.forEach((l, i) => {
      const [text, c, size, marks] = Array.isArray(l) ? l : [l, color, 18];
      ctx.font = `${Math.max(9, Math.round((size || 18) * Math.max(k, 0.75)))}px ${FONT}`;
      ctx.fillStyle = c || color;
      glow(c || color);
      const y = top + i * lh + lh / 2;
      ctx.fillText(text, W / 2, y);
      if (marks) { // a letter or two in another colour, over a blank in the line (e.g. the board's red H)
        const left = W / 2 - ctx.measureText(text).width / 2;
        ctx.textAlign = 'left';
        for (const m of marks) { ctx.fillStyle = m.color; glow(m.color); ctx.fillText(m.text, left + ctx.measureText(text.slice(0, m.at)).width, y); }
        ctx.textAlign = 'center';
      }
    });
  }

  // ---------------- high scores ----------------
  // The death screen's score: the total, what it was made of, and (if it made a board) the name being typed.
  function scoreLines(hs, deadT) {
    if (!hs) return [];
    const boardName = window.SETTINGS.stability.choices[hs.board].name.toUpperCase();
    const parts = hs.parts.map(([label, p]) => `${label} ${p.toLocaleString()}`);
    const half = Math.ceil(parts.length / 2);
    const out = [
      [`SCORE: ${hs.total.toLocaleString()}`, C.gold, 24],
      [parts.slice(0, half).join('   ·   '), C.dim, 14],
      parts.length > half ? [parts.slice(half).join('   ·   '), C.dim, 14] : '',
      hs.mult && hs.mult !== 1 ? [`${hs.mult > 1 ? 'Small ship bonus' : 'Big ship'} x${hs.mult}  (you started with a ${hs.startHold}-ton hold)`, hs.mult > 1 ? C.gold : C.dim, 14] : '',
      hs.debt ? [`Continues after GAME OVER: ${hs.continues}   (-${hs.debt.toLocaleString()})`, C.amber, 14] : '',
      hs.hardcore ? [`HARDCORE x${hs.hardcore}  (one ship, no continues)`, C.red, 16] : '',
    ];
    if (deadT <= 1.5) return out;
    if (hs.naming) {
      const cursor = Math.floor(Date.now() / 400) % 2 ? '_' : ' ';
      out.push('', [`A HIGH SCORE! #${hs.rank + 1} ON THE ${boardName} SPACE BOARD`, C.gold, 20],
        [`Type your name: ${hs.name}${cursor}`, C.white, 20],
        [`(up to ${window.SETTINGS.scores.nameLength} letters)    [ENTER] put it on the board    [ESC] no name: the ship's name is enough`, C.dim, 14]);
    } else if (hs.place >= 0) out.push([`On the board: #${hs.place + 1} in ${boardName} space. [H] on the title screen shows the high scores.`, C.gold, 15]);
    return out;
  }

  // The high-scores screen (H on the title): a board for each starting difficulty.
  function drawScores(view) {
    const S = window.SETTINGS, choices = S.stability.choices, b = N.scores.load().boards[view.board] || [];
    const tint = ['#7bed9f', C.green, '#ffb000', C.red][view.board] || C.green, WIDE = 99;
    const lines = [
      ['═══  HIGH SCORES  ═══', C.gold, 30],
      '',
      [`◄  ${choices[view.board].name.toUpperCase()} SPACE  ►`, tint, 20],
      '',
      [`${' #'.padEnd(4)}${'SCORE'.padStart(9)}   ${'PILOT'.padEnd(13)}${'SHIP'.padEnd(24)}${'ADRIFT'.padStart(8)}   HOW IT ENDED`.padEnd(WIDE), C.dim, 14],
    ];
    if (!b.length) lines.push('', ['No scores yet. Go and make one.', C.dim, 16]);
    b.forEach((e, i) => {
      const sel = i === view.sel, how = (e.continues ? `CONTINUED x${e.continues}: ` : '') + (e.cause || '').replace(/\.$/, '');
      const row = `${(sel ? '>' : ' ') + String(i + 1).padEnd(3)}${e.score.toLocaleString().padStart(9)}   ${(e.name || '-').slice(0, 12).padEnd(13)}${e.ship.slice(0, 23).padEnd(24)}${N.fmtTime(e.time).padStart(8)}   ${how.length > 38 ? how.slice(0, 37) + '…' : how}`;
      // (Every row the same width, so the columns line up. HARDCORE runs share the board, the user's call: just a
      // small red H in the blank after the score, so people can see how those scores were made.)
      lines.push([row.padEnd(WIDE), sel ? C.gold : C.green, 14, e.hardcore ? [{ at: 14, text: 'H', color: C.red }] : null]);
    });
    lines.push('', ['◄ ► change board    ▲ ▼ pick a ship    [ENTER] read its log    [H] or [ESC] back', C.dim, 14]);
    if (b.some((e) => e.hardcore)) lines.push(['H  HARDCORE: one ship, no continues, double points', C.red, 13]);
    lines.push(['Scores are kept in this browser, on this computer.', C.dim, 13]);
    box(lines);
  }

  N.draw = {
    init(context) { ctx = context; },
    frame(state, g, t, extra) {
      W = N.view.w; H = N.view.h;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';

      if (!g) {
        camX = t * 25; camY = t * 8;
        starTint = 0;
        wobble = 0;
        stars(camX, camY);
      } else {
        camX = g.ship.x; camY = g.ship.y;
        starTint = g.strange || 0;
        wobble = g.strange > 0.6 ? (g.strange - 0.6) * 6 : 0;
        wobbleT = t;
        stars(camX, camY);
        for (const v of g.vortices) if (onScreen(v.x, v.y, v.R)) drawVortex(v);
        for (const a of g.asteroids) if (onScreen(a.x, a.y, a.kind === 'shape' ? a.r * 4 + 80 : a.r)) drawRock(a, t);
        for (const st of g.stations) if (onScreen(st.x, st.y, st.r + 60)) drawStation(st, t);
        ctx.globalAlpha = 0.55; // wreckage: dimmer than live things
        for (const d of g.debris) if (onScreen(d.x, d.y, 40)) poly(d.x, d.y, d.angle, d.pts, d.color, false);
        ctx.globalAlpha = 1;
        for (const h of g.hulks || []) if (onScreen(h.x, h.y, h.r + 20)) drawHulk(h, t);
        for (const p of g.pods) if (onScreen(p.x, p.y, 20)) drawPod(p);
        for (const p of g.pickups) if (onScreen(p.x, p.y, 12)) drawPickup(p);
        for (const e of g.enemies) if (onScreen(e.x, e.y, e.r * 1.5)) drawEnemy(e);
        for (const m of g.monsters) if (!m.dead && onScreen(m.x, m.y, m.r * 3 + (m.segments ? m.segments.length * m.gap : 0))) drawMonster(m);
        if (tagsOn) drawMonsterTags(g);
        for (const b of g.bullets) if (onScreen(b.x, b.y, 8)) drawBullet(b);
        for (const m of g.missileShots || []) if (onScreen(m.x, m.y, 20)) drawMissile(m);
        for (const p of g.particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          poly(p.x, p.y, p.angle, [[-p.len / 2, 0], [p.len / 2, 0]], p.color, false);
        }
        ctx.globalAlpha = 1;
        if (state !== 'dead' && g.alive !== false) { drawTethers(g); drawShip(g.ship, t); }
        for (const d of g.ship.droneOut || []) drawDrone(d, t);
        if (g.beacon && state === 'playing' && g.time - (g.beacon.shownT ?? -99) < window.SETTINGS.sensors.showSeconds) drawBeacon(g, t);
        drawFlashes(g);
        drawPainted(g, t);
        drawBeam(g, t);
        ctx.font = `13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const f of g.floaters) {
          ctx.globalAlpha = Math.min(1, f.life);
          ctx.fillStyle = f.color;
          glow(f.color);
          ctx.fillText(f.text, sx(f.x), sy(f.y));
        }
        ctx.globalAlpha = 1;
        drawSensors(g);
        if (g.warpFlash > 0) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgba(220,235,255,${g.warpFlash * 0.85})`;
          ctx.fillRect(0, 0, W, H);
        }
        drawHud(g, t);
        drawWeapons(g);
        if (N.hasTurrets(g.ship)) drawGunnerPanel(g);
        if (state === 'playing' && N.input.mouseAim) { // a small vector crosshair where the mouse is
          const mx = N.input.mouseX(), my = N.input.mouseY();
          ctx.strokeStyle = C.green;
          glow(C.green);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(mx, my, 7, 0, Math.PI * 2);
          for (const [a, b] of [[-14, -9], [9, 14]]) {
            ctx.moveTo(mx + a, my); ctx.lineTo(mx + b, my);
            ctx.moveTo(mx, my + a); ctx.lineTo(mx, my + b);
          }
          ctx.stroke();
          ctx.lineWidth = 1.6;
        }
        if (state === 'playing' && (g.boardOffer || g.hulkOffer)) drawCapitalPrompt(g);
        else if (state === 'playing' && g.docking) drawTractor(g, t);
        if (state === 'docked' && g.docked) drawTrade(g);
        if (state === 'hail' && g.hail) drawHail(g);
        if (state === 'playing') drawBanner(g);
        if (g.selfDestruct != null && state !== 'dead') drawSelfDestruct(g);
        if (state === 'log') drawLog(g, extra.logScroll || 0);
        if (state === 'keys') drawKeys();
        if (state === 'cargo') drawCargo(g);
      }

      if (state === 'scores') drawScores(extra.scoresView);
      else if (state === 'scorelog') {
        const e = (N.scores.load().boards[extra.scoresView.board] || [])[extra.scoresView.sel];
        if (e) drawLog({ ship: { design: { name: e.ship } }, log: e.log }, extra.logScroll || 0);
      } else if (state === 'title') {
        const lines = [
          ['D R I F T W A R P', C.green, 44], // one word: DriftWarp (the user's nephew's call)
          '',
          ['There is no map. There is no home. There is only the ship.', C.dim, 16],
          '',
          N.input.mouseAim
            ? ['MOUSE AIM: the ship points at your mouse    W / S thrust and brake    A / D slide    click fires', C.green, 16]
            : ['W / Up main engine    S / Down brake    Left / Right (or Q / E) slide    A / D turn', C.green, 16],
          ['SPACE fire    F force field    H hail    1-9 weapons    0 warp    L ship\'s log    P pause', C.green, 16],
          [`[M] switch to ${N.input.mouseAim ? 'keyboard' : 'mouse'} aim    Every new game gives you a different ship.    F11 full screen`, C.dim, 16],
          '',
        ];
        // Stability: how fast space turns strange (the game's difficulty, though it never says so).
        // The options: Up / Down picks one, Left / Right changes it.
        const choices = window.SETTINGS.stability.choices, si = N.stability.index, ch = choices[si];
        const tint = ['#7bed9f', C.green, '#ffb000', C.red][si] || C.green;
        const rows = N.titleRows(), row = rows[Math.min(N.titleMenu.row, rows.length - 1)];
        // A saved ship's space and mode are locked in for its run (si is its space then: main.js): no arrows.
        const locked = !!extra.hasSave;
        lines.push([pick(`SPACE: ${ch.name.toUpperCase()}`, row === 'space', !locked && si > 0, !locked && si < choices.length - 1), tint, 20]);
        lines.push([ch.line, C.dim, 15]);
        const hard = locked && extra.savedHardcore !== null ? extra.savedHardcore : N.hardcore.on; // HARDCORE: one ship, x2
        lines.push([pick(hard ? 'MODE: HARDCORE   one ship, no continues, DOUBLE POINTS' : 'MODE: NORMAL   3 ships, free ships, continues', row === 'mode', !locked && hard, !locked && !hard),
          hard ? C.red : row === 'mode' ? C.green : C.dim, 15]);
        if (locked) lines.push(['(your ship keeps the space and mode it started in: [N] abandon ship to choose again)', C.dim, 13]);
        if (N.startCapital.offered) { // earned: start a new game in a capital ship
          const on = N.startCapital.on;
          lines.push([pick(on ? 'NEW SHIP: A CAPITAL SHIP (BRING A GUNNER)' : 'NEW SHIP: YOUR OWN', row === 'ship', on, !on),
            on ? C.gold : row === 'ship' ? C.green : C.dim, 15]);
        }
        lines.push(crewLine(row === 'crew'));
        const ask = N.pilotNames.ask; // high scores: ask for a pilot's name, or just the ship's
        lines.push([pick(ask ? 'HIGH SCORES: ASK FOR MY NAME' : 'HIGH SCORES: SHIP NAMES ONLY', row === 'names', !ask, ask), row === 'names' ? C.green : C.dim, 14]);
        lines.push(['▲ ▼ choose    ◄ ► change', C.dim, 13]);
        lines.push('');
        lines.push(musicLine());
        lines.push(['[H] high scores', C.gold, 15]);
        if (extra.hasSave) {
          lines.push(['[ENTER] continue drifting', C.green, 20]);
          lines.push(extra.abandonArmed
            ? ['Press N again to abandon your ship forever.', C.red, 16]
            : ['[N] abandon ship and start over', C.dim, 16]);
        } else {
          lines.push(['[ENTER] launch', C.green, 20]);
        }
        lines.push('');
        for (const c of CREDIT) lines.push([c, C.dim, 13]);
        box(lines);
      } else if (state === 'paused') {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        const known = g.factions.filter((f) => f.seen);
        const lines = [
          ['PAUSED', C.green, 32],
          '',
          ['Ship saved. You can close the game and come back any time.', C.dim, 16],
          ['When you do, you will be somewhere new.', C.dim, 16],
          '',
          [`Out here, space feels ${N.strangeWord(N.strangeLevel(g))}.    (${N.stability.choice.name} space)`, g.strange >= 0.2 ? CRYSTAL : C.dim, 15],
          '',
        ];
        const jd = N.missions.detail(g);
        if (jd) { lines.push([jd[0], C.gold, 18]); lines.push([jd[1], C.gold, 15]); lines.push(''); }
        const upKeys = Object.keys(N.UPGRADES).filter((k) => g.ship.up[k] > 0), mods = N.modulesFitted(g.ship);
        if (upKeys.length || mods.length) {
          lines.push([`UPGRADES (${N.upTotal(g.ship)} of ${window.SETTINGS.upgrades.max})`, C.gold, 18]);
          for (const k of upKeys) {
            const U = N.UPGRADES[k];
            lines.push([`${U.name} x${g.ship.up[k]}:  ${U.effect} ${N.upPercent(g.ship, k)}`, C.gold, 15]);
          }
          for (const k of mods) lines.push([N.moduleName(g.ship, k), N.MODULES[k].color, 15]);
          lines.push('');
        }
        const gone = known.filter((f) => f.retired);
        if (known.length) {
          lines.push(['KNOWN FACTIONS', C.green, 18]);
          for (const f of known.filter((x) => !x.retired)) {
            const att = N.attitude(f);
            const wars = f.wars.map((id) => g.factions.find((o) => o.id === id)).filter((o) => o && o.seen).map((o) => o.short);
            lines.push([`${f.name}  -  ${N.ACTIVITY_LABEL(f.activity).toLowerCase()}  -  ${att.word.toLowerCase()}` +
              (wars.length ? `  -  at war with ${wars.join(', ')}` : ''), f.color, 15]);
          }
          if (gone.length) lines.push([`Gone from these parts: ${gone.map((f) => f.name).join(', ')}`, C.dim, 14]);
          lines.push('');
        }
        lines.push(['[P] resume    [L] ship\'s log    [J] cargo hold    [K] keyboard shortcuts', C.green, 18]);
        lines.push(['[SHIFT+K] in flight: self-destruct (a 10-second countdown; K stops it)', C.dim, 15]);
        box(lines);
      } else if (state === 'lifelost' || state === 'gameover') { // CONTINUE? (the user's design)
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, 0, W, H);
        const ready = extra.deadT > 1.5;
        if (state === 'lifelost') {
          const left = (g.stats.lives || 1) - 1; // after this one
          box([
            ['SHIP LOST', C.red, 40],
            '',
            [extra.cause, C.amber, 18],
            '',
            [`SHIPS LEFT: ${'▲ '.repeat(left).trim()}`, C.green, 22],
            '',
            ready ? ['CONTINUE?', C.gold, 30] : '',
            ready ? ['[Y] YES: a fresh start somewhere else, everything you own kept', C.green, 17] : '',
            ready ? ['[N] NO: end the run here', C.dim, 16] : '',
          ]);
        } else {
          const total = N.scoreParts(g).total, after = total - Math.floor(total * window.SETTINGS.lives.continueCost);
          box([
            ['GAME OVER', C.red, 48],
            '',
            [extra.cause, C.amber, 18],
            '',
            [`SCORE: ${total.toLocaleString()}`, C.gold, 24],
            '',
            ready ? ['CONTINUE?   1 CREDIT', C.gold, 28] : '',
            ready ? [`It costs half your score: ${total.toLocaleString()} becomes ${after.toLocaleString()}.`, C.white, 16] : '',
            ready ? ['Whatever you earn after that still counts in full.', C.dim, 15] : '',
            ready ? ['[Y] CONTINUE        [N] NO: end the run with the score you have', C.green, 17] : '',
          ]);
        }
      } else if (state === 'dead') {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
        const st = g.stats, hs = extra.hiscore;
        box([
          ['SHIP LOST', C.red, 40],
          '',
          [`The ${g.ship.design.name} is lost.`, C.white, 18],
          N.upTotal(g.ship) ? [`${N.upTotal(g.ship)} upgrade${N.upTotal(g.ship) > 1 ? 's' : ''} went down with it.`, C.gold, 16] : '',
          g.ship.credits > 0 ? [`So did ${Math.floor(g.ship.credits).toLocaleString()} credits.`, C.gold, 16] : '',
          [extra.cause, C.amber, 18],
          '',
          [`Adrift for ${N.fmtTime(g.time)}`, C.green, 16],
          [`Rocks destroyed: ${st.rocks}    Ships destroyed: ${st.kills || 0}`, C.green, 16],
          [`Wrecks salvaged: ${st.pods}    Warp jumps: ${st.warps || 0}    Monsters killed: ${st.monsters || 0}` + (st.stations ? `    Stations destroyed: ${st.stations}` : ''), C.green, 16],
          st.ships ? [`Ships you flew this run: ${st.ships + 1}`, C.gold, 16] : '',
          [`The strangest space you reached: ${N.strangeWord(g.strangeMax || 0)}    (${N.stability.choice.name} space)`, (g.strangeMax || 0) ? CRYSTAL : C.dim, 16],
          st.pockets ? [`Times the warp drive dropped you somewhere wrong: ${st.pockets}`, CRYSTAL, 16] : '', // only said after the fact
          [`Distance drifted: ${Math.round(st.distance / 100).toLocaleString()} km`, C.green, 16],
          '',
          ...scoreLines(extra.hiscore, extra.deadT),
          '',
          ...(hs && hs.naming && extra.deadT > 1.5 ? [] : [
            extra.deadT > 1.5 ? ['[ENTER] a new ship, a new nowhere', C.green, 18] : '',
            extra.deadT > 1.5 ? ["[L] read the ship's log of this run", C.dim, 16] : '',
            extra.deadT > 1.5 ? ['[ESC] back to the title screen', C.dim, 16] : '',
            extra.deadT > 1.5 ? musicLine() : '',
            extra.deadT > 1.5 ? crewLine() : '',
          ]),
          '',
          extra.deadT > 1.5 ? [CREDIT[0], C.dim, 13] : '',
          extra.deadT > 1.5 ? [CREDIT[1], C.dim, 13] : '',
        ]);
      }
    },
  };
})(window.NWH);
