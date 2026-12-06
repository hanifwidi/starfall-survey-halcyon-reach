// Starfall Survey — screenshot scenes and the self-test. Every scene plays
// the real rules forward from a fresh world with the same autopilot a player
// could use, so each frame is what live play really looks like — and the
// same seed always gives the same frame.

import { STEP, WORLDS, HOME } from './config.js';
import { createWorld, resetWorld, stepWorld, startSurvey, selectTarget, surveyedCount, SCREEN_WIN } from './world.js';

const IDLE = { ax: 0, ay: 0, scan: false, launch: false };

function worldDef(id) {
  if (id === HOME.id) return HOME;
  return WORLDS.find((w) => w.id === id);
}

/** Fly the autopilot to a world and stop inside its survey range. */
function flyTo(world, id, maxSteps = 4200) {
  selectTarget(world, id);
  for (let i = 0; i < maxSteps; i += 1) {
    stepWorld(world, IDLE);
    if (world.screen === SCREEN_WIN) return true;
    if (world.screen !== 'play') return false;
    if (world.arrived) return true;
  }
  return false;
}

/** Survey the world the ship is already parked at. */
function surveyHere(world, maxSteps = 4200) {
  if (!startSurvey(world)) return false;
  for (let i = 0; i < maxSteps; i += 1) {
    const event = stepWorld(world, IDLE);
    if (event === 'survey-done') return true;
    if (world.screen !== 'play' || !world.survey) return false;
  }
  return false;
}

function launch(world) {
  stepWorld(world, { ax: 0, ay: 0, scan: false, launch: true });
}

/**
 * The full winning route, in survey order, with a refuel stop at home:
 * Thalassa, Kharos, Zephra, home, Nivea, the Shroud, home.
 * Returns { pass, reason, time, fuel, surveyed }.
 */
export function selftestPlaythrough(world) {
  resetWorld(world);
  launch(world);
  const route = ['thalassa', 'kharos', 'zephra', HOME.id, 'nivea', 'shroud', HOME.id];
  for (const id of route) {
    if (!flyTo(world, id)) {
      return { pass: false, reason: `could not reach ${worldDef(id).name}`, time: world.time, fuel: world.fuel, surveyed: surveyedCount(world) };
    }
    if (id !== HOME.id && !surveyHere(world)) {
      return { pass: false, reason: `could not survey ${worldDef(id).name}`, time: world.time, fuel: world.fuel, surveyed: surveyedCount(world) };
    }
    if (world.screen !== 'play' && world.screen !== SCREEN_WIN) {
      return { pass: false, reason: `mission ended early (${world.screen})`, time: world.time, fuel: world.fuel, surveyed: surveyedCount(world) };
    }
  }
  if (world.screen !== SCREEN_WIN) {
    return { pass: false, reason: `finished route but screen is ${world.screen}`, time: world.time, fuel: world.fuel, surveyed: surveyedCount(world) };
  }
  return { pass: true, reason: 'survey complete', time: world.time, fuel: world.fuel, surveyed: surveyedCount(world) };
}

/**
 * Set `world` to the named scene. 'start' is the title screen; 'play' is the
 * cover (two sites surveyed, ship mid-flight to Zephra); 'survey' is a scan
 * in progress at Nivea; 'end' is the win screen. Any other name is 'start'.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'play') {
    launch(world);
    flyTo(world, 'thalassa');
    surveyHere(world);
    flyTo(world, 'kharos');
    surveyHere(world);
    // Mid-flight to Zephra: autopilot line, thrust flame, two log entries.
    selectTarget(world, 'zephra');
    for (let i = 0; i < 4200; i += 1) {
      stepWorld(world, IDLE);
      if (world.ship.x > 520 || world.screen !== 'play') break;
    }
    return;
  }
  if (name === 'survey') {
    launch(world);
    flyTo(world, 'thalassa');
    surveyHere(world);
    flyTo(world, 'kharos');
    surveyHere(world);
    flyTo(world, 'zephra');
    surveyHere(world);
    flyTo(world, 'nivea');
    if (startSurvey(world)) {
      for (let i = 0; i < 4200; i += 1) {
        stepWorld(world, IDLE);
        if (!world.survey || world.survey.progress >= 0.62) break;
      }
    }
    return;
  }
  if (name === 'end') {
    selftestPlaythrough(world);
    return;
  }
  // 'start' or anything else: fresh world on the title screen.
}
