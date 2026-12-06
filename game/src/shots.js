// Starfall Survey — deterministic screenshot staging and comprehensive self-test.
// Every shot plays the real simulation rules forward from a fresh world so each
// frame matches live gameplay exactly — and the same seed always renders identically.

import { LAYOUT, FUEL, WORLDS, HOME, SURVEY_RANGE } from './config.js';
import {
  createWorld,
  resetWorld,
  stepWorld,
  startSurvey,
  selectTarget,
  surveyedCount,
  isRevealed,
  totalResources,
  worldById,
  distance,
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_WIN,
  SCREEN_FAIL,
} from './world.js';

const IDLE = { ax: 0, ay: 0, scan: false, launch: false };

function worldDef(id) {
  if (id === HOME.id) return HOME;
  return WORLDS.find((w) => w.id === id);
}

/** Fly the autopilot to a world and stop inside its orbital range. */
function flyTo(world, id, maxSteps = 4200) {
  selectTarget(world, id);
  for (let i = 0; i < maxSteps; i += 1) {
    stepWorld(world, IDLE);
    if (world.screen === SCREEN_WIN) return true;
    if (world.screen !== SCREEN_PLAY) return false;
    if (world.arrived) return true;
  }
  return false;
}

/** Wait docked at Meridian Gate until fuel reaches full tank. */
function refuelFull(world, maxSteps = 600) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (world.fuel >= FUEL.max) return true;
    stepWorld(world, IDLE);
    if (world.screen !== SCREEN_PLAY) return false;
  }
  return world.fuel >= FUEL.max;
}

/** Survey the world the ship is already parked beside. */
function surveyHere(world, maxSteps = 4200) {
  if (!startSurvey(world)) return false;
  for (let i = 0; i < maxSteps; i += 1) {
    const event = stepWorld(world, IDLE);
    if (event === 'survey-done' || event === 'signal-lock') return true;
    if (world.screen !== SCREEN_PLAY || !world.survey) return false;
  }
  return false;
}

function launch(world) {
  stepWorld(world, { ax: 0, ay: 0, scan: false, launch: true });
}

/**
 * Full winning route with a strategic refuel stop at Meridian Gate:
 * Thalassa -> Kharos -> Zephra -> Meridian Gate (refuel) -> Nivea -> The Shroud -> Meridian Gate.
 */
export function selftestPlaythrough(world) {
  resetWorld(world);
  launch(world);
  const route = ['thalassa', 'kharos', 'zephra', HOME.id, 'nivea', 'shroud', HOME.id];
  for (const id of route) {
    if (!flyTo(world, id)) {
      return {
        pass: false,
        reason: `could not reach ${worldDef(id).name}`,
        time: world.time,
        fuel: world.fuel,
        surveyed: surveyedCount(world),
      };
    }
    if (id === HOME.id) {
      if (world.screen === SCREEN_WIN) break;
      if (!refuelFull(world)) {
        return {
          pass: false,
          reason: 'could not refuel at Meridian Gate',
          time: world.time,
          fuel: world.fuel,
          surveyed: surveyedCount(world),
        };
      }
    } else if (!surveyHere(world)) {
      return {
        pass: false,
        reason: `could not survey ${worldDef(id).name}`,
        time: world.time,
        fuel: world.fuel,
        surveyed: surveyedCount(world),
      };
    }
    if (world.screen !== SCREEN_PLAY && world.screen !== SCREEN_WIN) {
      return {
        pass: false,
        reason: `mission ended early (${world.screen})`,
        time: world.time,
        fuel: world.fuel,
        surveyed: surveyedCount(world),
      };
    }
  }
  if (world.screen !== SCREEN_WIN) {
    return {
      pass: false,
      reason: `finished route but screen is ${world.screen}`,
      time: world.time,
      fuel: world.fuel,
      surveyed: surveyedCount(world),
    };
  }
  return {
    pass: true,
    reason: 'survey complete',
    time: world.time,
    fuel: world.fuel,
    surveyed: surveyedCount(world),
  };
}

/**
 * Comprehensive verification suite exercising physics, manual-flight scanning,
 * boundary clamping, scan interruption, Shroud gating, refueling, win, fail,
 * restart, mute state, and deterministic replay.
 */
export function runSelfTestSuite(seed = 20261207) {
  const checks = [];
  const check = (label, ok) => {
    checks.push(ok ? `PASS ${label}` : `FAIL ${label}`);
  };

  // 1. Fresh state & Shroud hidden gate.
  const w = createWorld(seed);
  const shroud = worldById('shroud');
  check('fresh: title screen and full fuel', w.screen === SCREEN_TITLE && w.fuel === FUEL.max && surveyedCount(w) === 0);
  check('gate: Shroud hidden before 3 surveys', !isRevealed(w, shroud));

  // 2. Launch transitions cleanly to play.
  launch(w);
  check('launch: enters play screen', w.screen === SCREEN_PLAY && w.log.length === 1);

  // 3. Shroud cannot be scanned before unlock even if ship sits right on it.
  w.ship.x = shroud.x;
  w.ship.y = shroud.y;
  check('gate: hidden Shroud refuses scan', !startSurvey(w, 'shroud') && !w.survey);

  // 4. Manual WASD flight moves ship, burns fuel, clears autopilot, and clamps inside map bounds.
  resetWorld(w);
  launch(w);
  selectTarget(w, 'zephra');
  for (let i = 0; i < 45; i += 1) {
    stepWorld(w, { ax: 1, ay: 0, scan: false, launch: false });
  }
  check('manual: thrust burns fuel & clears autopilot', w.target === null && w.fuel < FUEL.max && w.ship.vx > 20);
  // Push right hard toward Captain's Log boundary — ship must stay <= LAYOUT.maxX.
  w.ship.x = LAYOUT.maxX - 5;
  w.ship.vx = 200;
  for (let i = 0; i < 30; i += 1) {
    stepWorld(w, { ax: 1, ay: 0, scan: false, launch: false });
  }
  check('bounds: ship stays clear of Captain Log panel', w.ship.x <= LAYOUT.maxX);

  // 5. Manual-flight scan bugfix: ship with target===null parked near Thalassa can scan with E/Space!
  resetWorld(w);
  launch(w);
  const thalassa = worldById('thalassa');
  w.ship.x = thalassa.x - 40;
  w.ship.y = thalassa.y;
  w.ship.vx = 0;
  w.ship.vy = 0;
  w.target = null;
  const manualScanStarted = stepWorld(w, { ax: 0, ay: 0, scan: true, launch: false }) === 'scan-start';
  check('manual-scan: E/Space scans nearest world without target', manualScanStarted && w.survey?.worldId === 'thalassa');

  // 6. Drifting out of range aborts active scan cleanly.
  w.ship.x = thalassa.x - SURVEY_RANGE - 30;
  stepWorld(w, IDLE);
  check('scan-abort: drifting out of range cancels scan', w.survey === null && w.log.some((e) => e.text.includes('interrupted')));

  // 7. Docking at Meridian Gate refuels tank to 100 and logs refuel stop.
  selectTarget(w, HOME.id);
  w.ship.x = HOME.x + 30;
  w.ship.y = HOME.y;
  w.ship.vx = 0;
  w.ship.vy = 0;
  w.fuel = 40;
  const refueled = refuelFull(w);
  check('refuel: Meridian Gate restores tank to 100', refueled && w.fuel === FUEL.max && w.refuelStops === 1);

  // 8. Full winning playthrough: 3rd survey reveals Shroud, 5/5 sites, total 151, win screen & rating.
  const winRun = selftestPlaythrough(w);
  check('route: full winning tour completes', winRun.pass);
  check('sites: all 5/5 sites surveyed', winRun.surveyed === 5 && isRevealed(w, shroud));
  check(
    'resources: exact haul (40+35+45+30+1 = 151)',
    w.resources.H2O === 40 &&
      w.resources.Ti === 35 &&
      w.resources['He-3'] === 45 &&
      w.resources.Xe === 30 &&
      w.resources.Relic === 1 &&
      totalResources(w) === 151
  );
  check('win: screen & stats & rating populated', w.screen === SCREEN_WIN && Boolean(w.winStats?.rating?.grade));

  // 9. Out-of-fuel adrift fails cleanly instead of hanging.
  const doomed = createWorld(seed);
  launch(doomed);
  doomed.fuel = 0.6;
  doomed.ship.x = 500;
  doomed.ship.y = 260;
  for (let i = 0; i < 600; i += 1) {
    stepWorld(doomed, { ax: 1, ay: 0, scan: false, launch: false });
    if (doomed.screen === SCREEN_FAIL) break;
  }
  check('fail: out of fuel adrift ends mission', doomed.screen === SCREEN_FAIL && doomed.fuel === 0);

  // 10. Direct non-stop autopilot route has real fuel pressure (low margin or dry without refuel).
  const direct = createWorld(seed);
  launch(direct);
  for (const id of ['thalassa', 'kharos', 'zephra', 'nivea', 'shroud', HOME.id]) {
    if (!flyTo(direct, id)) break;
    if (id !== HOME.id && !surveyHere(direct)) break;
  }
  check('depth: direct no-refuel route creates real fuel tension', direct.screen === SCREEN_FAIL || direct.fuel < 35);

  // 11. Restart returns cleanly to title while preserving mute preference.
  w.muted = true;
  resetWorld(w);
  check('restart: clean reset to title keeping mute', w.screen === SCREEN_TITLE && w.fuel === FUEL.max && w.muted === true);
  w.muted = false;

  // 12. Deterministic repeat playthrough gives identical time, fuel, and haul.
  const again = selftestPlaythrough(w);
  check(
    'determinism: repeat route matches exactly',
    again.pass &&
      Math.abs(again.time - winRun.time) < 1e-6 &&
      Math.abs(again.fuel - winRun.fuel) < 1e-6 &&
      totalResources(w) === 151
  );

  // 13. Orbital parking check: ship parks clear of planet center during scan.
  const orbitCheck = createWorld(seed);
  launch(orbitCheck);
  flyTo(orbitCheck, 'nivea');
  const nivea = worldById('nivea');
  const orbitDist = distance(orbitCheck.ship.x, orbitCheck.ship.y, nivea.x, nivea.y);
  check('orbit: autopilot parks outside planet disc inside scan range', orbitDist >= nivea.radius + 10 && orbitDist <= SURVEY_RANGE);

  const passed = checks.filter((c) => c.startsWith('PASS')).length;
  return { pass: passed === checks.length, passed, total: checks.length, checks, finalWorld: w };
}

/**
 * Set `world` to the named screenshot scene:
 *   'start'  — title console card over star map
 *   'play'   — hero cover: 2 sites charted, ship mid-burn with plume & trail to ringed Zephra
 *   'survey' — active scan of Nivea (62%) with scan beam, orbital standoff, and revealed Shroud
 *   'end'    — Survey Complete victory card with Rank, mission stats, and full haul
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'play') {
    launch(world);
    flyTo(world, 'thalassa');
    surveyHere(world);
    flyTo(world, 'kharos');
    surveyHere(world);
    // Brief captain's log pause (~1.8s, zero fuel burned), then active mid-burn to Zephra.
    for (let i = 0; i < 110; i += 1) stepWorld(world, IDLE);
    selectTarget(world, 'zephra');
    for (let i = 0; i < 48; i += 1) {
      stepWorld(world, IDLE);
      if (world.screen !== SCREEN_PLAY) break;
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
