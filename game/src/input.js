// Floodlit Derby — keyboard + mouse input. One job: read devices, expose state.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    switchPressed: false,
    restartPressed: false,
    startPressed: false,
    pausePressed: false,
    mutePressed: false,
    clickX: 0,
    clickY: 0,
    clickShot: false,
    mouseX: 0,
    mouseY: 0,
  };
  let shootChargeStart = 0;

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function updateMove() {
    let x = 0;
    let y = 0;
    if (keys.has('left')) x -= 1;
    if (keys.has('right')) x += 1;
    if (keys.has('up')) y -= 1;
    if (keys.has('down')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) { if (KEYMAP[e.code]) e.preventDefault(); return; }
    if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); updateMove(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.add(e.code); updateMove(); return; }
    if (e.code === 'KeyX') state.passPressed = true;
    if (e.code === 'KeyC' || e.code === 'Space') {
      if (!state.shootHeld) { state.shootHeld = true; shootChargeStart = performance.now(); }
      e.preventDefault();
    }
    if (e.code === 'KeyQ') state.switchPressed = true;
    if (e.code === 'KeyR') state.restartPressed = true;
    if (e.code === 'Enter') state.startPressed = true;
    if (e.code === 'KeyP') state.pausePressed = true;
    if (e.code === 'KeyM') state.mutePressed = true;
  });

  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) { keys.delete(KEYMAP[e.code]); updateMove(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.delete(e.code); updateMove(); return; }
    if (e.code === 'KeyC' || e.code === 'Space') {
      if (state.shootHeld) {
        state.shootHeld = false;
        state.shootReleased = true;
        state.shootCharge = Math.min(1, (performance.now() - shootChargeStart) / 900);
      }
    }
  });

  window.addEventListener('blur', () => { keys.clear(); updateMove(); state.shootHeld = false; });

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    state.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
    state.clickShot = true;
    state.startPressed = true;
  });

  // Edge-triggered flags are consumed once per frame by the game loop.
  state.consumeEdges = function consumeEdges() {
    const edges = {
      pass: state.passPressed,
      shootRelease: state.shootReleased,
      shootCharge: state.shootCharge || 0,
      switch: state.switchPressed,
      restart: state.restartPressed,
      start: state.startPressed,
      pause: state.pausePressed,
      mute: state.mutePressed,
      clickShot: state.clickShot,
      clickX: state.clickX,
      clickY: state.clickY,
    };
    state.passPressed = false;
    state.shootReleased = false;
    state.shootCharge = 0;
    state.switchPressed = false;
    state.restartPressed = false;
    state.startPressed = false;
    state.pausePressed = false;
    state.mutePressed = false;
    state.clickShot = false;
    return edges;
  };

  state.shootChargeNow = function shootChargeNow() {
    if (!state.shootHeld) return 0;
    return Math.min(1, (performance.now() - shootChargeStart) / 900);
  };

  return state;
}
