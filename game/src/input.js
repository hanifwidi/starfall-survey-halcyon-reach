// Starfall Survey — keyboard and mouse controls.
// WASD/Arrows thrust manually (with real drift), click a world or press 1–6
// to autopilot, E/Space/click-in-range to scan, R to restart, M to mute.

import { FIELD, LAYOUT, WORLDS, HOME, SURVEY_RANGE, UI_RECTS } from './config.js';
import {
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_WIN,
  SCREEN_FAIL,
  worldById,
  isRevealed,
  selectTarget,
  selectPoint,
  startSurvey,
  distance,
} from './world.js';

function inRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
  };
}

/** World at a canvas point, for click and hover feedback. */
export function worldAtPoint(world, x, y) {
  const defs = [HOME, ...WORLDS];
  for (const def of defs) {
    if (!isRevealed(world, def)) continue;
    if (distance(x, y, def.x, def.y) <= def.radius + 16) return def;
  }
  return null;
}

function hoveredButton(world, x, y) {
  if (inRect(x, y, UI_RECTS.muteBtn)) return 'mute';
  if (world.screen === SCREEN_TITLE && inRect(x, y, UI_RECTS.launchBtn)) return 'launch';
  if (world.screen === SCREEN_WIN && inRect(x, y, UI_RECTS.winReplayBtn)) return 'replay';
  if (world.screen === SCREEN_FAIL && inRect(x, y, UI_RECTS.failReplayBtn)) return 'replay';
  return null;
}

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
    if (mag > 1) {
      ax /= mag;
      ay /= mag;
    }
    input.ax = ax;
    input.ay = ay;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    keys.add(event.code);
    thrustFromKeys();

    if (event.code === 'Enter' || event.code === 'Space') {
      if (world.screen === SCREEN_TITLE) {
        input.launch = true;
        onEvent('click');
      } else if (world.screen === SCREEN_PLAY) {
        input.scan = true;
      } else if (event.code === 'Enter') {
        input.restart = true;
        onEvent('click');
      }
    }
    if (event.code === 'KeyE' && world.screen === SCREEN_PLAY) {
      input.scan = true;
    }
    if (event.code === 'KeyR') {
      input.restart = true;
      onEvent('click');
    }
    if (event.code === 'KeyM') {
      input.mute = true;
    }
    if (
      world.screen === SCREEN_PLAY &&
      ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(event.code)
    ) {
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

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = canvasPoint(canvas, event);
    const btn = hoveredButton(world, x, y);
    const overWorld = world.screen === SCREEN_PLAY ? worldAtPoint(world, x, y) : null;
    world.hover = { x, y, worldId: overWorld ? overWorld.id : null, button: btn };
    canvas.style.cursor = btn || overWorld ? 'pointer' : 'crosshair';
  });

  canvas.addEventListener('mouseleave', () => {
    world.hover = { x: -1, y: -1, worldId: null, button: null };
    canvas.style.cursor = 'crosshair';
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = canvasPoint(canvas, event);

    // Top-bar Mute toggle works on any screen.
    if (inRect(x, y, UI_RECTS.muteBtn)) {
      input.mute = true;
      return;
    }

    if (world.screen === SCREEN_TITLE) {
      input.launch = true;
      onEvent('click');
      return;
    }
    if (world.screen === SCREEN_WIN && inRect(x, y, UI_RECTS.winReplayBtn)) {
      input.restart = true;
      onEvent('click');
      return;
    }
    if (world.screen === SCREEN_FAIL && inRect(x, y, UI_RECTS.failReplayBtn)) {
      input.restart = true;
      onEvent('click');
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;

    // Clicking a revealed world selects it; clicking one in range starts scanning it.
    const def = worldAtPoint(world, x, y);
    if (def) {
      if (world.survey && world.survey.worldId === def.id) {
        return; // Keep active survey undisturbed.
      }
      const shipDist = distance(world.ship.x, world.ship.y, def.x, def.y);
      if (def.id !== HOME.id && !world.surveyed.includes(def.id) && shipDist <= SURVEY_RANGE) {
        if (startSurvey(world, def.id)) {
          onEvent('scan-start');
          return;
        }
      }
      selectTarget(world, def.id);
      onEvent('click');
      return;
    }

    // Ignore clicks on HUD bars or Captain's Log so the ship never flies under UI.
    if (
      y <= LAYOUT.topBar ||
      y >= FIELD.height - LAYOUT.bottomBar ||
      x >= LAYOUT.logX - 6
    ) {
      return;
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

export { worldById };
