// Starfall Survey — the simulation. One fixed-step world: a survey ship with
// real thrust-and-drift physics, five survey sites, fuel that makes every route
// a genuine decision, deterministic exhaust/discovery effects, and a captain's
// log that records every discovery.

import {
  FIELD,
  LAYOUT,
  STEP,
  SHIP,
  FUEL,
  SURVEY_RANGE,
  WORLDS,
  HOME,
  SECONDS_PER_DAY,
  LOG_MAX,
} from './config.js';
import { mulberry32, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_FAIL = 'fail';

export function createWorld(seed = 20261207) {
  const rand = mulberry32(seed);
  const stars = [];
  const tints = ['cool', 'white', 'white', 'warm'];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [105, 62, 26][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: range(rand, 4, FIELD.width - 4),
        y: range(rand, LAYOUT.topBar + 4, FIELD.height - LAYOUT.bottomBar - 4),
        r: range(rand, 0.55, 1.05 + layer * 0.55),
        tw: range(rand, 0, Math.PI * 2),
        layer,
        tint: tints[Math.floor(rand() * tints.length)],
        flare: layer === 2 && i < 8,
      });
    }
  }
  const nebulas = [
    { x: 850, y: 195, r: 210, hue: 'violet' },
    { x: 255, y: 390, r: 195, hue: 'teal' },
    { x: 590, y: 120, r: 180, hue: 'rose' },
    { x: 640, y: 400, r: 165, hue: 'violet' },
  ];
  const world = {
    seed,
    stars,
    nebulas,
    screen: SCREEN_TITLE,
    ship: { x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: 0, thrusting: false },
    fuel: FUEL.start,
    fuelBurned: 0,
    refuelStops: 0,
    needsRefuelLog: false,
    time: 0,
    surveyed: [],
    resources: { H2O: 0, Ti: 0, 'He-3': 0, Xe: 0, Relic: 0 },
    log: [],
    target: null,
    survey: null,
    docked: true,
    arrived: false,
    winStats: null,
    failReason: '',
    muted: false,
    scanPulse: 0,
    particles: [],
    effects: [],
    hover: { x: -1, y: -1, worldId: null, button: null },
  };
  logAdd(world, 'Meridian ready at Meridian Gate. Five sites await charting.');
  return world;
}

export function resetWorld(world) {
  const wasMuted = world.muted;
  const fresh = createWorld(world.seed);
  fresh.muted = wasMuted;
  Object.keys(fresh).forEach((key) => {
    world[key] = fresh[key];
  });
}

export function dayOf(world) {
  return Math.floor(world.time / SECONDS_PER_DAY) + 1;
}

export function logAdd(world, text) {
  const clean = text.replace(/^Day \d+ — /, '');
  world.log.push({ day: dayOf(world), text: clean });
  if (world.log.length > LOG_MAX) world.log.shift();
}

export function worldById(id) {
  if (id === HOME.id) return HOME;
  return WORLDS.find((w) => w.id === id) || null;
}

export function isRevealed(world, def) {
  if (!def || !def.hiddenUntilSurveys) return true;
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

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Rough fuel estimate for flying from the ship to a world on autopilot. */
export function estimateFuelTo(world, def) {
  if (!def) return 0;
  const d = Math.max(0, distance(world.ship.x, world.ship.y, def.x, def.y) - (def.radius + 26));
  const flightFuel = (d / (SHIP.maxSpeed * 0.78)) * FUEL.thrustPerSecond * 0.85;
  const scanFuel = def.surveySeconds && !world.surveyed.includes(def.id)
    ? def.surveySeconds * FUEL.surveyPerSecond
    : 0;
  return Math.max(1, Math.round(flightFuel + scanFuel));
}

/** Nearest revealed, unsurveyed world inside SURVEY_RANGE, or null. */
export function nearestSurveyableWorld(world) {
  let best = null;
  let bestDist = Infinity;
  for (const def of WORLDS) {
    if (world.surveyed.includes(def.id)) continue;
    if (!isRevealed(world, def)) continue;
    const d = distance(world.ship.x, world.ship.y, def.x, def.y);
    if (d <= SURVEY_RANGE && d < bestDist) {
      best = def;
      bestDist = d;
    }
  }
  return best;
}

/** The world or point the autopilot is steering toward, or null. */
export function targetWorld(world) {
  if (!world.target) return null;
  if (world.target.kind === 'world') return worldById(world.target.id);
  return { x: world.target.x, y: world.target.y, radius: 6, id: null };
}

/**
 * Orbital parking standoff point around a world so the ship parks beside the
 * planet (inside SURVEY_RANGE / dockRange) instead of sitting on top of its art.
 */
function orbitalGoal(ship, target) {
  if (!target.id) return { x: target.x, y: target.y, stopDist: 10 };
  const standoff =
    target.id === HOME.id
      ? HOME.radius + 34
      : Math.min(target.radius + 36, SURVEY_RANGE - 14);
  const dx = ship.x - target.x;
  const dy = ship.y - target.y;
  const d = Math.hypot(dx, dy);
  const ux = d > 1 ? dx / d : 1;
  const uy = d > 1 ? dy / d : 0;
  return {
    x: target.x + ux * standoff,
    y: target.y + uy * standoff,
    stopDist: 10,
  };
}

/**
 * Thrust vector (unit, or zero) that flies the ship to its orbital parking
 * point and brakes cleanly inside survey range. Same code steers live play and
 * the self-test.
 */
export function autopilotThrust(world) {
  const ship = world.ship;
  const target = targetWorld(world);
  if (!target) return { x: 0, y: 0, arrived: false };

  const goal = orbitalGoal(ship, target);
  const centerDist = distance(ship.x, ship.y, target.x, target.y);
  const goalDx = goal.x - ship.x;
  const goalDy = goal.y - ship.y;
  const goalDist = Math.hypot(goalDx, goalDy);
  const speed = Math.hypot(ship.vx, ship.vy);

  const inZone = target.id
    ? (target.id === HOME.id ? centerDist <= FUEL.dockRange - 6 : centerDist <= SURVEY_RANGE - 8)
    : goalDist <= 12;

  if (inZone && goalDist <= goal.stopDist + 14 && speed < 38) {
    return { x: 0, y: 0, arrived: true };
  }

  const desired = Math.min(SHIP.maxSpeed * 0.86, goalDist * 1.15);
  const ux = goalDist > 0.5 ? goalDx / goalDist : 0;
  const uy = goalDist > 0.5 ? goalDy / goalDist : 0;
  const dvx = ux * desired - ship.vx;
  const dvy = uy * desired - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 12) return { x: 0, y: 0, arrived: inZone && speed < 45 };
  return { x: dvx / mag, y: dvy / mag, arrived: false };
}

export function selectTarget(world, id) {
  if (id && world.survey && world.survey.worldId === id) {
    // Clicking the world currently being scanned keeps the scan intact.
    world.target = { kind: 'world', id };
    return;
  }
  world.target = id ? { kind: 'world', id } : null;
  world.arrived = false;
  world.survey = null;
}

export function selectPoint(world, x, y) {
  const cx = Math.max(LAYOUT.minX, Math.min(LAYOUT.maxX, x));
  const cy = Math.max(LAYOUT.minY, Math.min(LAYOUT.maxY, y));
  world.target = { kind: 'point', x: cx, y: cy };
  world.arrived = false;
  world.survey = null;
}

/**
 * Start scanning a revealed, unsurveyed world within SURVEY_RANGE.
 * Works seamlessly for BOTH click-to-autopilot AND manual WASD flight.
 */
export function startSurvey(world, preferredId = null) {
  if (world.screen !== SCREEN_PLAY || world.survey) return false;
  let def = null;
  if (preferredId) {
    const candidate = worldById(preferredId);
    if (
      candidate &&
      candidate.id !== HOME.id &&
      !world.surveyed.includes(candidate.id) &&
      isRevealed(world, candidate) &&
      distance(world.ship.x, world.ship.y, candidate.x, candidate.y) <= SURVEY_RANGE
    ) {
      def = candidate;
    }
  }
  if (!def) {
    const target = targetWorld(world);
    if (target && target.id && target.id !== HOME.id) {
      const candidate = worldById(target.id);
      if (
        candidate &&
        !world.surveyed.includes(candidate.id) &&
        isRevealed(world, candidate) &&
        distance(world.ship.x, world.ship.y, candidate.x, candidate.y) <= SURVEY_RANGE
      ) {
        def = candidate;
      }
    }
  }
  if (!def) {
    def = nearestSurveyableWorld(world);
  }
  if (!def) return false;
  world.target = { kind: 'world', id: def.id };
  world.arrived = true;
  world.survey = { worldId: def.id, progress: 0 };
  return true;
}

function addEffect(world, effect) {
  world.effects.push(effect);
  if (world.effects.length > 16) world.effects.shift();
}

function spawnThrustParticle(world) {
  const ship = world.ship;
  const backAngle = ship.angle + Math.PI;
  const spread = Math.sin(world.time * 47) * 0.24;
  const speed = 42 + (Math.sin(world.time * 73) * 0.5 + 0.5) * 34;
  world.particles.push({
    x: ship.x + Math.cos(backAngle) * 11,
    y: ship.y + Math.sin(backAngle) * 11,
    vx: ship.vx * 0.25 + Math.cos(backAngle + spread) * speed,
    vy: ship.vy * 0.25 + Math.sin(backAngle + spread) * speed,
    life: 0.42,
    maxLife: 0.42,
    r: 2.4,
  });
  if (world.particles.length > 48) world.particles.shift();
}

function stepEffects(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.effects.length - 1; i >= 0; i -= 1) {
    const e = world.effects[i];
    e.age += dt;
    if (e.age >= e.duration) world.effects.splice(i, 1);
  }
}

function computeRating(time, fuelLeft, refuelStops) {
  if (refuelStops === 0 && fuelLeft >= 5 && time <= 65) {
    return { grade: 'S', title: 'Master Cartographer' };
  }
  if (time <= 58 && fuelLeft >= 30) {
    return { grade: 'S', title: 'Master Cartographer' };
  }
  if (time <= 80 && fuelLeft >= 15) {
    return { grade: 'A', title: 'Veteran Starfarer' };
  }
  return { grade: 'B', title: 'Halcyon Pathfinder' };
}

function completeSurvey(world) {
  const def = worldById(world.survey.worldId);
  world.survey = null;
  if (!def) return '';
  world.surveyed.push(def.id);
  world.resources[def.resourceShort] += def.amount;
  logAdd(world, `${def.name}: ${def.resource} +${def.amount}. ${def.blurb}`);
  addEffect(world, {
    kind: 'ring',
    x: def.x,
    y: def.y,
    startR: def.radius + 4,
    endR: def.radius + 52,
    color: def.colors[0],
    age: 0,
    duration: 0.9,
  });
  addEffect(world, {
    kind: 'popup',
    x: def.x,
    y: def.y - def.radius - 10,
    text: `+${def.amount} ${def.resource}`,
    color: def.colors[0],
    age: 0,
    duration: 1.8,
  });

  if (world.surveyed.length === WORLDS.length) {
    logAdd(world, 'All five sites charted. Return to Meridian Gate to complete the survey.');
    addEffect(world, {
      kind: 'ring',
      x: HOME.x,
      y: HOME.y,
      startR: HOME.radius + 8,
      endR: HOME.radius + 70,
      color: '#ffd166',
      age: 0,
      duration: 1.4,
    });
    return 'survey-done';
  }
  if (world.surveyed.length === 3) {
    const shroud = worldById('shroud');
    logAdd(world, 'Triangulation lock! Unknown signal resolved as THE SHROUD.');
    if (shroud) {
      addEffect(world, {
        kind: 'ring',
        x: shroud.x,
        y: shroud.y,
        startR: 12,
        endR: 92,
        color: '#c9a7ff',
        age: 0,
        duration: 1.4,
      });
    }
    return 'signal-lock';
  }
  return 'survey-done';
}

export function startMission(world) {
  if (world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    world.log = [];
    logAdd(world, 'Survey underway. Chart all five worlds, then return to Meridian Gate.');
  }
}

function dockCheck(world, dt) {
  const d = distance(world.ship.x, world.ship.y, HOME.x, HOME.y);
  const nowDocked = d <= FUEL.dockRange;
  const justDocked = nowDocked && !world.docked;
  world.docked = nowDocked;
  let refuelEvent = '';

  if (nowDocked && world.fuel < FUEL.max - 15) {
    world.needsRefuelLog = true;
  }
  if (nowDocked && world.fuel < FUEL.max) {
    world.fuel = Math.min(FUEL.max, world.fuel + FUEL.refuelPerSecond * dt);
    if (world.fuel >= FUEL.max && world.needsRefuelLog) {
      world.needsRefuelLog = false;
      world.refuelStops += 1;
      logAdd(world, 'Docked at Meridian Gate. Fuel tanks topped off for deep legs.');
      refuelEvent = 'refuel-full';
    }
  }
  if (nowDocked && world.surveyed.length === WORLDS.length) {
    world.screen = SCREEN_WIN;
    world.ship.thrusting = false;
    world.target = null;
    const fuelLeft = Math.round(world.fuel);
    const rating = computeRating(world.time, fuelLeft, world.refuelStops);
    world.winStats = {
      time: world.time,
      fuel: fuelLeft,
      fuelBurned: Math.round(world.fuelBurned),
      refuelStops: world.refuelStops,
      rating,
      resources: { ...world.resources },
      total: totalResources(world),
    };
    logAdd(world, 'SURVEY COMPLETE. The Halcyon Reach is charted.');
    return 'win';
  }
  if (refuelEvent) return refuelEvent;
  if (justDocked) return 'dock';
  return '';
}

/**
 * One fixed step. `input` is { ax, ay } manual thrust (-1..1 each),
 * { scan } to start a survey, { launch } to leave the title screen.
 * Returns an event string for sounds.
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.screen === SCREEN_TITLE) {
    if (input.launch) startMission(world);
    world.scanPulse += dt;
    return '';
  }
  if (world.screen !== SCREEN_PLAY) {
    world.scanPulse += dt;
    stepEffects(world, dt);
    return '';
  }

  world.time += dt;
  world.scanPulse += dt;
  stepEffects(world, dt);
  const ship = world.ship;

  // Thrust: manual keys win; otherwise autopilot flies toward the target.
  let ax = input.ax || 0;
  let ay = input.ay || 0;
  if (ax === 0 && ay === 0 && world.target) {
    const auto = autopilotThrust(world);
    ax = auto.x;
    ay = auto.y;
    world.arrived = auto.arrived;
  } else if (ax !== 0 || ay !== 0) {
    world.target = null;
    world.arrived = false;
  }

  const mag = Math.hypot(ax, ay);
  ship.thrusting = mag > 0.05 && world.fuel > 0;
  if (ship.thrusting) {
    const nx = ax / (mag || 1);
    const ny = ay / (mag || 1);
    ship.vx += nx * SHIP.accel * dt;
    ship.vy += ny * SHIP.accel * dt;
    const burned = Math.min(world.fuel, FUEL.thrustPerSecond * dt);
    world.fuel = Math.max(0, world.fuel - burned);
    world.fuelBurned += burned;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.angle = Math.atan2(ship.vy, ship.vx);
    // Deterministic exhaust trail every 2nd tick.
    if (Math.floor(world.time / STEP) % 2 === 0) {
      spawnThrustParticle(world);
    }
  }

  // Drift: velocity decays gently, so coasting is free and pulsing saves fuel.
  const decay = Math.pow(SHIP.drag, dt * 10);
  ship.vx *= decay;
  ship.vy *= decay;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft bounce off the playable star-map borders (never behind HUD or Log).
  if (ship.x < LAYOUT.minX) {
    ship.x = LAYOUT.minX;
    ship.vx = Math.abs(ship.vx) * 0.4;
  }
  if (ship.x > LAYOUT.maxX) {
    ship.x = LAYOUT.maxX;
    ship.vx = -Math.abs(ship.vx) * 0.4;
  }
  if (ship.y < LAYOUT.minY) {
    ship.y = LAYOUT.minY;
    ship.vy = Math.abs(ship.vy) * 0.4;
  }
  if (ship.y > LAYOUT.maxY) {
    ship.y = LAYOUT.maxY;
    ship.vy = -Math.abs(ship.vy) * 0.4;
  }

  if (input.scan) {
    if (startSurvey(world)) return 'scan-start';
  }

  // An active survey holds lock only while the ship remains within scan range.
  if (world.survey) {
    const def = worldById(world.survey.worldId);
    if (distance(ship.x, ship.y, def.x, def.y) > SURVEY_RANGE + 6) {
      world.survey = null;
      logAdd(world, `Scan of ${def.name} interrupted — drifted out of range.`);
    } else {
      // Aim nose gently toward the planet while scanning so the beam aligns cleanly.
      const aim = Math.atan2(def.y - ship.y, def.x - ship.x);
      let diff = aim - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, dt * 8);

      world.survey.progress += dt / def.surveySeconds;
      const scanBurn = Math.min(world.fuel, FUEL.surveyPerSecond * dt);
      world.fuel = Math.max(0, world.fuel - scanBurn);
      world.fuelBurned += scanBurn;
      if (world.survey.progress >= 1) {
        return completeSurvey(world);
      }
    }
  }

  const dockEvent = dockCheck(world, dt);
  if (dockEvent === 'win') return 'win';

  if (world.fuel <= 0 && !world.docked) {
    world.screen = SCREEN_FAIL;
    world.ship.thrusting = false;
    world.failReason = 'Fuel tanks ran dry between the stars.';
    logAdd(world, 'Fuel exhausted. Distress beacon active — adrift in the Reach.');
    return 'fail';
  }

  if (dockEvent) return dockEvent;
  return ship.thrusting ? 'thrust' : '';
}
