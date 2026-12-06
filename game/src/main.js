// Starfall Survey — boot and fixed-step game loop.
// Live play runs at 60 updates/second regardless of display refresh rate;
// ?shot= stages one deterministic frozen frame; ?selftest=1 runs the full
// automated rule suite and reports PASS/FAIL in #selftest and document.title.

import { FIELD, STEP } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import { stageShot, runSelfTestSuite } from './shots.js';
import {
  playClick,
  playScanStart,
  playSurveyDone,
  playSignalLock,
  playDock,
  playRefuelFull,
  playWin,
  playFail,
  playThrustTick,
  setMuted,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const parsedSeed = params.has('seed') ? Number(params.get('seed')) : NaN;
const seed = Number.isFinite(parsedSeed) ? parsedSeed : 20261207;

const world = createWorld(seed);
const input = createInput(canvas, world, (event) => {
  if (event === 'click') playClick();
  if (event === 'scan-start') playScanStart();
});

let animTime = 0;
let thrustTickAt = 0;

function playEvent(event) {
  if (event === 'survey-done') playSurveyDone();
  else if (event === 'signal-lock') playSignalLock();
  else if (event === 'dock') playDock();
  else if (event === 'refuel-full') playRefuelFull();
  else if (event === 'win') playWin();
  else if (event === 'fail') playFail();
  else if (event === 'scan-start') playScanStart();
}

function draw(t) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawWorld(ctx, world, t);
}

// --- Screenshot staging: one deterministic frame, no animation loop. ---
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  draw(6.5);
  document.title = `Starfall Survey — shot ${shot}`;
} else if (params.get('selftest') === '1') {
  // --- Self-test: full gameplay & edge-case suite through the real rules. ---
  const suite = runSelfTestSuite(seed);
  const text = `${suite.passed}/${suite.total} self-test checks passed — ${suite.checks.join(' | ')}`;
  const el = document.getElementById('selftest');
  el.textContent = text;
  document.title = suite.pass ? `SELFTEST PASS (${suite.passed}/${suite.total})` : `SELFTEST FAIL (${suite.passed}/${suite.total})`;
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawWorld(ctx, suite.finalWorld, 6.5);
} else {
  // --- Live play. ---
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    animTime += dt;
    acc += dt;
    const flags = input.consume();
    if (flags.mute) {
      world.muted = !world.muted;
      setMuted(world.muted);
    }
    if (flags.restart) {
      resetWorld(world);
    } else {
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        const event = stepWorld(
          world,
          { ax: input.ax, ay: input.ay, scan: flags.scan, launch: flags.launch },
          STEP
        );
        playEvent(event);
        if (event === 'thrust' && animTime - thrustTickAt > 0.24) {
          thrustTickAt = animTime;
          playThrustTick();
        }
        flags.scan = false;
        flags.launch = false;
        acc -= STEP;
        steps += 1;
      }
      if (steps === 5) acc = 0;
    }
    draw(animTime);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
