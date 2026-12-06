// Starfall Survey — boot and the fixed-step game loop. Live play runs at
// 60 updates a second whatever the display rate; ?shot= stages one frozen
// frame for a screenshot; ?selftest=1 plays the whole winning route and
// reports PASS/FAIL in #selftest and the document title.

import { FIELD, STEP } from './config.js';
import { createWorld, resetWorld, stepWorld, SCREEN_TITLE, SCREEN_PLAY } from './world.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import { stageShot, selftestPlaythrough } from './shots.js';
import { playClick, playScanStart, playSurveyDone, playDock, playWin, playFail, playThrustTick, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const world = createWorld(20261207);
const input = createInput(canvas, world, (event) => {
  if (event === 'click') playClick();
  if (event === 'scan-start') playScanStart();
});

let animTime = 0;
let thrustTickAt = 0;
let muted = false;

function playEvent(event) {
  if (event === 'survey-done') playSurveyDone();
  else if (event === 'dock') playDock();
  else if (event === 'win') playWin();
  else if (event === 'fail') playFail();
  else if (event === 'scan-start') playScanStart();
}

function draw(t) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawWorld(ctx, world, t);
}

// --- Screenshot staging: one deterministic frame, no loop. ---
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  draw(6.5);
  document.title = `Starfall Survey — shot ${shot}`;
} else if (params.get('selftest') === '1') {
  // --- Self-test: the whole winning route through the real rules. ---
  const checks = [];
  const result = selftestPlaythrough(world);
  checks.push(result.pass ? 'PASS route: survey complete' : `FAIL route: ${result.reason}`);
  checks.push(result.surveyed === 5 ? 'PASS sites: 5/5 surveyed' : `FAIL sites: ${result.surveyed}/5`);
  checks.push(world.screen === 'win' ? 'PASS screen: win' : `FAIL screen: ${world.screen}`);
  // Fuel out, adrift, must fail instead of hanging.
  const doomed = createWorld(20261207);
  stepWorld(doomed, { ax: 0, ay: 0, scan: false, launch: true });
  doomed.fuel = 0.5;
  doomed.ship.x = 500;
  doomed.ship.y = 300;
  let failEvent = '';
  for (let i = 0; i < 600; i += 1) {
    failEvent = stepWorld(doomed, { ax: 1, ay: 0, scan: false, launch: false });
    if (doomed.screen === 'fail') break;
  }
  checks.push(doomed.screen === 'fail' ? 'PASS fuel: out of fuel fails the mission' : 'FAIL fuel: no fail on empty tank');
  // Restart returns to the title screen.
  resetWorld(world);
  checks.push(world.screen === SCREEN_TITLE ? 'PASS restart: back to title' : `FAIL restart: ${world.screen}`);
  // Re-run the route so the final frame is the win screen.
  const again = selftestPlaythrough(world);
  checks.push(again.pass ? 'PASS route (repeat): deterministic win' : `FAIL route (repeat): ${again.reason}`);
  const passed = checks.filter((c) => c.startsWith('PASS')).length;
  const text = `${passed}/${checks.length} self-test checks passed — ${checks.join(' | ')}`;
  const el = document.getElementById('selftest');
  el.textContent = text;
  document.title = passed === checks.length ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  draw(6.5);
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
      muted = !muted;
      setMuted(muted);
    }
    if (flags.restart) {
      resetWorld(world);
    } else {
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        const event = stepWorld(world, { ax: input.ax, ay: input.ay, scan: flags.scan, launch: flags.launch }, STEP);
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
