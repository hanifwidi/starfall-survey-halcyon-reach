// Starfall Survey — the simulation. One fixed-step world: a survey ship with
// real thrust-and-drift physics, five survey sites, fuel that makes a route
// a decision, and a captain's log that remembers every discovery.

import { FIELD, STEP, SHIP, FUEL, SURVEY_RANGE, WORLDS, HOME, SECONDS_PER_DAY, LOG_MAX } from './config.js';
import { mulberry32, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_FAIL = 'fail';

export function createWorld(seed = 20261207) {
  const rand = mulberry32(seed);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [90, 55, 28][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: range(rand, 0, FIELD.width),
        y: range(rand, 0, FIELD.height),
        r: range(rand, 0.6, 1.1 + layer * 0.5),
        tw: range(rand, 0, Math.PI * 2),
        layer,
      });
    }
  }
  const nebulas = [
    { x: 980, y: 130, r: 210, hue: 'violet' },
    { x: 240, y: 400, r: 170, hue: 'teal' },
    { x: 620, y: 420, r: 150, hue: 'violet' },
  ];
  const world = {
    seed,
    stars,
    nebulas,
    screen: SCREEN_TITLE,
    ship: { x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: 0, thrusting: false },
    fuel: FUEL.start,
    time: 0,
    surveyed: [],
    resources: { 'H2O': 0, Ti: 0, 'He-3': 0, Xe: 0, Relic: 0 },
    log: [],
    target: null,
    survey: null,
    docked: false,
    arrived: false,
    winStats: null,
    failReason: '',
    muted: false,
    scanPulse: 0,
  };
  logAdd(world, 'Day 1 — Launched from Meridian Gate. Five sites to chart.');
  return world;
}

export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
}

export function dayOf(world) {
  return Math.floor(world.time / SECONDS_PER_DAY) + 1;
}

export function logAdd(world, text) {
  world.log.push({ day: dayOf(world), text });
  if (world.log.length > LOG_MAX) world.log.shift();
}

export function worldById(id) {
  if (id === HOME.id) return HOME;
  return WORLDS.find((w) => w.id === id) || null;
}

export function isRevealed(world, def) {
  if (!def.hiddenUntilSurveys) return true;
  return world.surveyed.length >= def.hiddenUntilSurveys;
}

export function surveyedCount(world) {
  return world.surveyed.length;
}

export function totalResources(world) {
  return Object.values(world.resources).reduce((a, b) => a + b, 0);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The world the autopilot is steering toward, or null. */
export function targetWorld(world) {
  if (!world.target) return null;
  if (world.target.kind === 'world') return worldById(world.target.id);
  return { x: world.target.x, y: world.target.y, radius: 6, id: null };
}

/**
 * Thrust vector (unit, or zero) that flies the ship to its target and stops
 * inside survey range. Same code steers the live game and the self-test.
 */
export function autopilotThrust(world) {
  const ship = world.ship;
  const target = targetWorld(world);
  if (!target) return { x: 0, y: 0, arrived: false };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const stopDist = target.id ? SURVEY_RANGE - 14 : 10;
  if (dist <= stopDist && speed < 42) return { x: 0, y: 0, arrived: true };
  const desired = Math.min(SHIP.maxSpeed * 0.85, dist * 0.9);
  const ux = dx / (dist || 1);
  const uy = dy / (dist || 1);
  const dvx = ux * desired - ship.vx;
  const dvy = uy * desired - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 10) return { x: 0, y: 0, arrived: dist <= stopDist };
  return { x: dvx / mag, y: dvy / mag, arrived: false };
}

export function selectTarget(world, id) {
  world.target = id ? { kind: 'world', id } : null;
  world.arrived = false;
  world.survey = null;
}

export function selectPoint(world, x, y) {
  world.target = { kind: 'point', x, y };
  world.arrived = false;
  world.survey = null;
}

export function startSurvey(world) {
  if (world.screen !== SCREEN_PLAY || world.survey) return false;
  const target = targetWorld(world);
  if (!target || !target.id) return false;
  const def = worldById(target.id);
  if (!def || def.id === HOME.id) return false;
  if (world.surveyed.includes(def.id)) return false;
  if (!isRevealed(world, def)) return false;
  if (distance(world.ship.x, world.ship.y, def.x, def.y) > SURVEY_RANGE) return false;
  world.survey = { worldId: def.id, progress: 0 };
  logAdd(world, `Day ${dayOf(world)} — Scanning ${def.name}…`);
  return true;
}

function completeSurvey(world) {
  const def = worldById(world.survey.worldId);
  world.survey = null;
  if (!def) return;
  world.surveyed.push(def.id);
  world.resources[def.resourceShort] += def.amount;
  logAdd(world, `Day ${dayOf(world)} — ${def.name}: ${def.resource} +${def.amount}. ${def.blurb}`);
  if (def.id === 'shroud') {
    logAdd(world, `Day ${dayOf(world)} — The Relic hums. The Reach is charted. Return home.`);
  } else if (world.surveyed.length === 3) {
    logAdd(world, `Day ${dayOf(world)} — Long-range sweep: an unknown signal resolves at the map's edge.`);
  }
}

export function startMission(world) {
  if (world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    logAdd(world, `Day ${dayOf(world)} — Survey under way. Chart all five sites, then come home.`);
  }
}

function dockCheck(world) {
  const d = distance(world.ship.x, world.ship.y, HOME.x, HOME.y);
  world.docked = d <= FUEL.dockRange;
  if (world.docked && world.fuel < FUEL.max) {
    world.fuel = Math.min(FUEL.max, world.fuel + FUEL.refuelPerSecond * STEP);
  }
  if (world.docked && world.surveyed.length === WORLDS.length) {
    world.screen = SCREEN_WIN;
    world.winStats = {
      time: world.time,
      fuel: Math.round(world.fuel),
      resources: { ...world.resources },
      total: totalResources(world),
    };
    logAdd(world, `Day ${dayOf(world)} — SURVEY COMPLETE. All five sites charted.`);
  }
}

/**
 * One fixed step. `input` is { ax, ay } manual thrust (-1..1 each),
 * { scan } to start a survey, { launch } to leave the title screen.
 * Returns an event string for sounds: 'thrust' | 'survey-done' | 'win' |
 * 'fail' | 'dock' | ''.
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.screen === SCREEN_TITLE) {
    if (input.launch) startMission(world);
    world.scanPulse += dt;
    return '';
  }
  if (world.screen !== SCREEN_PLAY) return '';

  world.time += dt;
  world.scanPulse += dt;
  const ship = world.ship;

  // Thrust: manual keys win; otherwise the autopilot flies the target.
  let ax = input.ax || 0;
  let ay = input.ay || 0;
  let auto = null;
  if (ax === 0 && ay === 0 && world.target) {
    auto = autopilotThrust(world);
    ax = auto.x;
    ay = auto.y;
    world.arrived = auto.arrived;
  } else if (ax !== 0 || ay !== 0) {
    world.target = null;
    world.arrived = false;
  }
  const mag = Math.hypot(ax, ay);
  ship.thrusting = mag > 0.05;
  if (ship.thrusting) {
    const nx = ax / (mag || 1);
    const ny = ay / (mag || 1);
    ship.vx += nx * SHIP.accel * dt;
    ship.vy += ny * SHIP.accel * dt;
    world.fuel = Math.max(0, world.fuel - FUEL.thrustPerSecond * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  // Drift: velocity decays slowly, so coasting is free and flying is a choice.
  const decay = Math.pow(SHIP.drag, dt * 10);
  ship.vx *= decay;
  ship.vy *= decay;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft bounce off the map's edge.
  if (ship.x < 24) { ship.x = 24; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > FIELD.width - 24) { ship.x = FIELD.width - 24; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 56) { ship.y = 56; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > FIELD.height - 24) { ship.y = FIELD.height - 24; ship.vy = -Math.abs(ship.vy) * 0.4; }

  if (input.scan) {
    if (startSurvey(world)) return 'scan-start';
  }

  // A running survey needs the ship to stay in range.
  if (world.survey) {
    const def = worldById(world.survey.worldId);
    if (distance(ship.x, ship.y, def.x, def.y) > SURVEY_RANGE + 6) {
      world.survey = null;
      logAdd(world, `Day ${dayOf(world)} — Scan of ${def.name} lost. Hold position to survey.`);
    } else {
      world.survey.progress += dt / def.surveySeconds;
      world.fuel = Math.max(0, world.fuel - FUEL.surveyPerSecond * dt);
      if (world.survey.progress >= 1) {
        completeSurvey(world);
        return 'survey-done';
      }
    }
  }

  const wasDocked = world.docked;
  dockCheck(world);
  if (world.screen === SCREEN_WIN) return 'win';
  if (world.docked && !wasDocked) return 'dock';

  if (world.fuel <= 0 && !world.docked) {
    world.screen = SCREEN_FAIL;
    world.failReason = 'Out of fuel, adrift between the stars.';
    logAdd(world, `Day ${dayOf(world)} — Fuel exhausted. Rescue beacon sent.`);
    return 'fail';
  }
  return ship.thrusting ? 'thrust' : '';
}
