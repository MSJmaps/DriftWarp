// High scores (the user's design): points for everything a run achieved, and a top-10 board for each starting
// difficulty (Very stable, Stable, Unstable, Terrifying), kept in this browser from game to game. A run that makes
// the top 10 types a name (up to 12 letters) on the death screen. On the title screen, H shows the boards; pick a
// ship and Enter reads its whole log. Every number is in `scores` in settings.js.
(function (N) {
  const S = () => window.SETTINGS.scores;
  const KEY = 'drift-warp-scores-v1';

  // Title-screen option (the user's call: you die a lot, so never nag): ask for a pilot's name for a high score,
  // or just put the ship's name on the board without a word. Remembered between games.
  const NAMES_KEY = 'drift-warp-pilot-names';
  N.pilotNames = {
    get ask() { try { return localStorage.getItem(NAMES_KEY) !== 'ship'; } catch (e) { return true; } },
    toggle() { try { localStorage.setItem(NAMES_KEY, this.ask ? 'ship' : 'ask'); } catch (e) { /* ignore */ } },
  };

  // ---------------- counting as you play ----------------
  N.scoreShipKill = function (g, e) {
    const P = S().ships;
    g.stats.shipPts = (g.stats.shipPts || 0) + (e.capital ? P.capital : P.bySize[e.size] || P.bySize[0]);
  };
  N.scoreMonsterKill = function (g, m) {
    const P = S().monsters;
    const pts = m.type === 'leviathan' ? P.leviathan : m.type === 'mite' ? P.mite : Math.max(P.min, Math.min(P.max, Math.round(m.r * P.perRadius)));
    g.stats.monsterPts = (g.stats.monsterPts || 0) + pts;
  };

  // ---------------- the score ----------------
  N.scoreParts = function (g) {
    const P = S(), st = g.stats, strangest = Math.max(st.strangest || 0, g.strangeMax || 0);
    const parts = [
      ['Time adrift', Math.floor((g.time || 0) / 60) * P.perMinute],
      ['Ships destroyed', st.shipPts || 0],
      ['Monsters killed', st.monsterPts || 0],
      ['Stations destroyed', (st.stations || 0) * P.perStation],
      ['Rocks destroyed', (st.rocks || 0) * P.perRock],
      ['Wrecks salvaged', (st.pods || 0) * P.perWreck],
      ['Jobs done', (st.jobs || 0) * P.perJob],
      ['Credits earned', Math.floor((st.earned || 0) / P.creditsPerPoint)],
      ['Warp jumps', (st.warps || 0) * P.perWarp],
      ['Strangest space', P.strangest[strangest] || 0],
      ['Capital ship taken', st.capital ? P.capital : 0],
    ].filter(([, pts]) => pts > 0);
    // The ship you started with (the user's design): smaller hold, harder game, more points.
    const start = st.startHold || window.SETTINGS.cargo.capacity * g.ship.design.cargoMul;
    const mult = Math.round(Math.max(P.shipSizeMin, Math.min(P.shipSizeMax,
      Math.pow(window.SETTINGS.cargo.capacity / start, P.shipSizePower))) * 100) / 100;
    const sum = parts.reduce((t, [, p]) => t + p, 0), debt = st.scoreDebt || 0; // (paid continues: main.js)
    const hard = st.hardcore ? window.SETTINGS.lives.hardcoreMult : 1; // HARDCORE: one ship, every point counts double
    return { parts, sum, mult, debt, continues: st.continues || 0, hardcore: st.hardcore ? hard : 0, startHold: Math.round(start),
      total: Math.max(0, Math.round(sum * mult * hard) - debt) };
  };

  // ---------------- the boards ----------------
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && Array.isArray(d.boards)) return d;
    } catch (e) { /* ignore */ }
    return { boards: window.SETTINGS.stability.choices.map(() => []) };
  }
  function store(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* saving is best-effort */ }
  }
  const board = (d, i) => (d.boards[i] = d.boards[i] || []);

  N.scores = {
    load,
    // Where this score would land on its board (0 = top), or -1 if it doesn't make the top 10.
    rank(boardIndex, total) {
      if (total <= 0) return -1;
      const b = board(load(), boardIndex);
      const i = b.findIndex((e) => total > e.score);
      const at = i < 0 ? b.length : i;
      return at < S().topN ? at : -1;
    },
    // Puts a finished run on its board. The ship's log goes with it, so you can read it later.
    add(boardIndex, entry) {
      const d = load(), b = board(d, boardIndex);
      b.push(entry);
      b.sort((a, c) => c.score - a.score);
      d.boards[boardIndex] = b.slice(0, S().topN);
      store(d);
      return d.boards[boardIndex].indexOf(entry);
    },
    entryFor(g, name, cause) {
      const { parts, total } = N.scoreParts(g);
      return {
        score: total, name: name || '', ship: g.ship.design.name, cause, // (no name: the ship's name stands for it)
        continues: g.stats.continues || 0, // paid continues (after GAME OVER), shown on the board
        hardcore: !!g.stats.hardcore,       // one ship, double points: shown on the board (a flex)
        time: g.time, strangest: Math.max(g.stats.strangest || 0, g.strangeMax || 0), parts,
        date: new Date().toISOString().slice(0, 10),
        log: (g.log || []).slice(-S().logLines).map((m) => ({ t: m.t, text: m.text, color: m.color })),
      };
    },
  };
})(window.NWH);
