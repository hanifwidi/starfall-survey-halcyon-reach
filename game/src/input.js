// Starfall Survey — keyboard and mouse. WASD/arrows thrust, click a world
// to autopilot to it, E or Space (or a click in range) surveys, R restarts.

import { FIELD, WORLDS, HOME, SURVEY_RANGE } from './config.js';
import { worldById, isRevealed, selectTarget, selectPoint, startSurvey, startMission } from './world.js';

/**
 * Build the input state for a canvas. `onEvent` is called with sound names
 * ('click', 'scan-start') so main.js can play them.
 */
export function createInput(canvas, world, onEvent) {
  const keys = new Set();
  const input = {
    ax: 0,
    ay: 0,
    scan: false,
    launch: false,
    restart: false,
    mute: false,
  };

  function thrustFromKeys() {
    let ax = 0;
    let ay = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) ax -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) ax += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) ay -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) ay += 1;
    const mag = Math.hypot(ax, ay);
    if (mag > 1) { ax /= mag; ay /= mag; }
    input.ax = ax;
    input.ay = ay;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    thrustFromKeys();
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (world.screen === 'title') input.launch = true;
      else input.scan = true;
    }
    if (event.code === 'KeyE') input.scan = true;
    if (event.code === 'KeyR') input.restart = true;
    if (event.code === 'KeyM') input.mute = true;
    if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(event.code)) {
      const index = Number(event.code.slice(-1)) - 1;
      const defs = [HOME, ...WORLDS];
      const def = defs[index];
      if (def && (def.id === HOME.id || isRevealed(world, def))) {
        selectTarget(world, def.id);
        onEvent('click');
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    thrustFromKeys();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    thrustFromKeys();
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    const y = ((event.clientY - rect.top) / rect.height) * FIELD.height;
    if (world.screen === 'title') {
      input.launch = true;
      return;
    }
    if (world.screen !== 'play') return;
    // Clicking a world selects it; clicking one already in range surveys it.
    const defs = [HOME, ...WORLDS];
    for (const def of defs) {
      if (!isRevealed(world, def)) continue;
      const d = Math.hypot(x - def.x, y - def.y);
      if (d <= def.radius + 16) {
        if (def.id !== HOME.id && !world.surveyed.includes(def.id)
          && d <= SURVEY_RANGE && Math.hypot(world.ship.x - def.x, world.ship.y - def.y) <= SURVEY_RANGE) {
          if (startSurvey(world)) onEvent('scan-start');
        } else {
          selectTarget(world, def.id);
        }
        onEvent('click');
        return;
      }
    }
    selectPoint(world, x, y);
    onEvent('click');
  });

  /** Edge-triggered flags are consumed once per frame by main.js. */
  input.consume = () => {
    const out = { scan: input.scan, launch: input.launch, restart: input.restart, mute: input.mute };
    input.scan = false;
    input.launch = false;
    input.restart = false;
    input.mute = false;
    return out;
  };

  return input;
}

/** World at a canvas point, for hover text. */
export function worldAtPoint(world, x, y) {
  const defs = [HOME, ...WORLDS];
  for (const def of defs) {
    if (!isRevealed(world, def)) continue;
    if (Math.hypot(x - def.x, y - def.y) <= def.radius + 14) return def;
  }
  return null;
}

export { worldById };
