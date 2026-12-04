// Keyboard and mouse input.
//
// Two ways to fly (press M to switch; your choice is remembered):
//   Keyboard aim: A / D turn the ship, W / Up main engine, S / Down brake, Left / Right (or Q / E) slide, Space fires.
//   Mouse aim:    the ship turns toward the mouse pointer, W / Up main engine, S / Down brake,
//                 A / D (or Left / Right, Q / E) slide, left mouse button (or Space) fires.
(function (N) {
  const down = new Set();
  const pressed = new Set();
  const block = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const AIM_KEY = 'drift-warp-mouse-aim';

  let mouseX = window.innerWidth / 2, mouseY = window.innerHeight / 2 - 120, mouseDown = false;
  let mouseAim = !!window.SETTINGS.controls.mouseAim;
  try { const v = localStorage.getItem(AIM_KEY); if (v !== null) mouseAim = v === '1'; } catch (e) { /* ignore */ }

  let shiftHeld = false; // also read from each key press itself, so Shift+key always counts
  const typed = [];      // characters typed this frame (for typing a name into the high scores)
  addEventListener('keydown', (e) => {
    if (block.has(e.code)) e.preventDefault();
    if (e.key && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) typed.push(e.key);
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
    shiftHeld = e.shiftKey;
    if (N.audio) N.audio.unlock(); // browsers only allow sound after a key press
  });
  addEventListener('keyup', (e) => { down.delete(e.code); shiftHeld = e.shiftKey; });
  addEventListener('blur', () => { down.clear(); mouseDown = false; shiftHeld = false; });
  addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });
  addEventListener('mousedown', (e) => {
    if (e.button === 0) mouseDown = true;
    if (e.button === 2) pressed.add('MouseRight'); // missiles: paint a target, then fire at it
    if (N.audio) N.audio.unlock();
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
  let wheel = 0;
  addEventListener('wheel', (e) => { wheel += Math.sign(e.deltaY); }, { passive: true });
  addEventListener('contextmenu', (e) => e.preventDefault()); // the right button is for missiles, not a menu

  const any = (...codes) => codes.some((c) => down.has(c));
  const leftKeys = () => any('ArrowLeft', 'KeyQ') || (mouseAim && any('KeyA'));   // side-thruster keys on the left
  const rightKeys = () => any('ArrowRight', 'KeyE') || (mouseAim && any('KeyD')); // ...and on the right

  N.input = {
    thrust: () => any('KeyW', 'ArrowUp'),
    reverse: () => any('KeyS', 'ArrowDown'),
    left: () => !mouseAim && any('KeyA'),       // rotate (keyboard aim only)
    right: () => !mouseAim && any('KeyD'),
    // Side thrusters. Normally a key on the right slides you right (the thruster on the ship's left side fires).
    // With swapSideThrusters, a key on the right fires the thruster on the ship's RIGHT side, pushing you left.
    strafeLeft: () => (window.SETTINGS.controls.swapSideThrusters ? rightKeys() : leftKeys()),
    strafeRight: () => (window.SETTINGS.controls.swapSideThrusters ? leftKeys() : rightKeys()),
    fire: () => any('Space') || (mouseAim && mouseDown),
    shift: () => shiftHeld || any('ShiftLeft', 'ShiftRight'),
    pressed: (code) => pressed.has(code),
    anyPressed: () => [...pressed].some((c) => !c.startsWith('Shift')), // any key this frame (Shift on its own doesn't count)
    endFrame: () => { pressed.clear(); wheel = 0; typed.length = 0; },
    typed: () => typed.join(''), // what was typed this frame
    wheel: () => wheel, // scroll steps this frame (positive = down)
    // Mouse aim
    get mouseAim() { return mouseAim; },
    setMouseAim(on) {
      mouseAim = !!on;
      try { localStorage.setItem(AIM_KEY, mouseAim ? '1' : '0'); } catch (e) { /* ignore */ }
    },
    mouseX: () => mouseX,
    mouseY: () => mouseY,
  };
})(window.NWH);
