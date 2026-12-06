// Starfall Survey — everything the player sees, drawn on one 1280x480 canvas:
// deep-space star chart, five distinctive worlds (including ringed gas giant
// and deep-space anomaly), the survey ship Meridian with thrust plume and scan
// beam, clean zero-overlap HUD, Captain's Log, and glass-console overlays.

import {
  FIELD,
  LAYOUT,
  WORLDS,
  HOME,
  FUEL,
  SURVEY_RANGE,
  PALETTE,
  FONT,
  UI_RECTS,
} from './config.js';
import {
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_WIN,
  SCREEN_FAIL,
  dayOf,
  formatTime,
  surveyedCount,
  totalResources,
  isRevealed,
  targetWorld,
  worldById,
  nearestSurveyableWorld,
  estimateFuelTo,
  distance,
} from './world.js';

const { topBar: TOP_BAR, bottomBar: BOTTOM_BAR, logX: LOG_X, logW: LOG_W, logY: LOG_Y, logH: LOG_H } = LAYOUT;

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBackground(ctx, world, t) {
  const grad = ctx.createLinearGradient(0, 0, FIELD.width * 0.4, FIELD.height);
  grad.addColorStop(0, PALETTE.spaceEdge);
  grad.addColorStop(0.55, '#090e22');
  grad.addColorStop(1, PALETTE.space);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Layered nebulae.
  for (const neb of world.nebulas) {
    const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    const col =
      neb.hue === 'violet' ? PALETTE.nebulaA : neb.hue === 'teal' ? PALETTE.nebulaB : PALETTE.nebulaC;
    g.addColorStop(0, col);
    g.addColorStop(0.6, col.replace(/0\.\d+\)/, '0.035)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }

  // Subtle star-chart range arcs radiating from Meridian Gate.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP_BAR, LOG_X - 4, FIELD.height - TOP_BAR - BOTTOM_BAR);
  ctx.clip();
  ctx.strokeStyle = 'rgba(148, 168, 210, 0.065)';
  ctx.lineWidth = 1;
  for (const r of [245, 480, 725]) {
    ctx.beginPath();
    ctx.arc(HOME.x, HOME.y, r, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  }
  // Subtle meridian baseline.
  ctx.strokeStyle = 'rgba(148, 168, 210, 0.045)';
  ctx.setLineDash([4, 10]);
  ctx.beginPath();
  ctx.moveTo(HOME.x + 42, HOME.y);
  ctx.lineTo(LOG_X - 18, HOME.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Twinkling multi-tint starfield with delicate flares on bright stars.
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(t * 1.35 + star.tw);
    ctx.globalAlpha = twinkle * (star.layer === 0 ? 0.55 : star.layer === 1 ? 0.85 : 1);
    ctx.fillStyle =
      star.tint === 'warm'
        ? PALETTE.starWarm
        : star.tint === 'cool'
          ? PALETTE.starCool
          : star.layer === 2
            ? PALETTE.star
            : PALETTE.starDim;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
    if (star.flare) {
      ctx.globalAlpha = twinkle * 0.45;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.9;
      const fl = star.r * 3.4;
      ctx.beginPath();
      ctx.moveTo(star.x - fl, star.y);
      ctx.lineTo(star.x + fl, star.y);
      ctx.moveTo(star.x, star.y - fl);
      ctx.lineTo(star.x, star.y + fl);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Faint chart designation in bottom-left map corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(148, 164, 194, 0.32)';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText('HALCYON REACH  //  CHART SECTOR 04', 14, FIELD.height - BOTTOM_BAR - 10);
}

function drawZephraRingHalf(ctx, def, front) {
  ctx.save();
  ctx.translate(def.x, def.y);
  ctx.rotate(-0.3);
  const startA = front ? 0 : Math.PI;
  const endA = front ? Math.PI : Math.PI * 2;
  // Outer translucent ring band.
  ctx.strokeStyle = front ? 'rgba(232, 224, 255, 0.58)' : 'rgba(195, 178, 238, 0.34)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, def.radius * 1.62, def.radius * 0.38, 0, startA, endA);
  ctx.stroke();
  // Inner crisp golden-lavender ring.
  ctx.strokeStyle = front ? 'rgba(255, 226, 170, 0.42)' : 'rgba(220, 198, 255, 0.22)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, def.radius * 1.36, def.radius * 0.31, 0, startA, endA);
  ctx.stroke();
  ctx.restore();
}

function drawPlanetLabel(ctx, def, titleText, subtitleText, titleColor, isHover) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 12.5px ${FONT}`;
  const titleW = ctx.measureText(titleText).width;
  ctx.font = `500 11px ${FONT}`;
  const subW = ctx.measureText(subtitleText).width;
  const boxW = Math.max(titleW, subW) + 16;
  const boxH = 31;

  // Position cleanly OUTSIDE radius + 16 target ring with zero overlap.
  const isBottom = def.labelPos === 'bottom';
  const boxY = isBottom ? def.y + def.radius + 20 : def.y - def.radius - 20 - boxH;
  const boxX = def.x - boxW / 2;

  ctx.fillStyle = isHover ? 'rgba(14, 24, 52, 0.86)' : 'rgba(7, 11, 24, 0.72)';
  roundRect(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.fill();
  if (isHover) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = titleColor;
  ctx.font = `700 12.5px ${FONT}`;
  ctx.fillText(titleText, def.x, boxY + 13);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 11px ${FONT}`;
  ctx.fillText(subtitleText, def.x, boxY + 26);
  ctx.restore();
}

function drawPlanet(ctx, world, def, t) {
  const revealed = isRevealed(world, def);
  const isHover = world.hover.worldId === def.id;

  if (!revealed) {
    // Uncharted signal: mysterious radar-ping ghost with clear lock hint.
    ctx.save();
    const ping = (t * 0.45) % 1;
    ctx.strokeStyle = `rgba(176, 156, 255, ${(1 - ping) * 0.35})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + ping * 22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 170, 206, 0.52)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(124, 92, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b9c6e4';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('? ? ?', def.x, def.y + 4);
    ctx.restore();

    drawPlanetLabel(ctx, def, 'UNKNOWN SIGNAL', `Chart 3 sites to lock (${surveyedCount(world)}/3)`, '#b5c2df', false);
    return;
  }

  const surveyed = world.surveyed.includes(def.id);

  // Outer atmospheric glow.
  const glow = ctx.createRadialGradient(def.x, def.y, def.radius * 0.5, def.x, def.y, def.radius * 1.85);
  glow.addColorStop(0, `${def.colors[1]}55`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(def.x - def.radius * 2, def.y - def.radius * 2, def.radius * 4, def.radius * 4);

  // Zephra's rear ring half goes BEHIND the sphere.
  if (def.id === 'zephra') {
    drawZephraRingHalf(ctx, def, false);
  }

  // Planet sphere body.
  const body = ctx.createRadialGradient(
    def.x - def.radius * 0.36,
    def.y - def.radius * 0.38,
    def.radius * 0.12,
    def.x,
    def.y,
    def.radius
  );
  body.addColorStop(0, def.colors[0]);
  body.addColorStop(0.58, def.colors[1]);
  body.addColorStop(1, def.colors[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
  ctx.fill();

  // Clipped surface artistry per world.
  ctx.save();
  ctx.beginPath();
  ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
  ctx.clip();

  if (def.id === 'zephra') {
    // Curved atmospheric bands + swirling storm oval.
    const bandColors = [
      'rgba(255, 240, 255, 0.17)',
      'rgba(45, 18, 92, 0.28)',
      'rgba(220, 190, 255, 0.2)',
      'rgba(38, 15, 78, 0.26)',
      'rgba(255, 224, 180, 0.14)',
    ];
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillStyle = bandColors[i + 2];
      ctx.beginPath();
      ctx.ellipse(def.x, def.y + i * 11, def.radius * 1.15, 4.5, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 206, 158, 0.34)';
    ctx.beginPath();
    ctx.ellipse(def.x + 9, def.y + 8, 8.5, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'kharos') {
    // Wind-swept dune striations + shaded craters with lit rims.
    ctx.fillStyle = 'rgba(255, 220, 175, 0.12)';
    ctx.fillRect(def.x - def.radius, def.y - 12, def.radius * 2, 5);
    ctx.fillRect(def.x - def.radius, def.y + 7, def.radius * 2, 6);
    [
      [-12, -8, 6.5],
      [10, 6, 8.5],
      [3, -14, 4.5],
      [-5, 13, 5.5],
    ].forEach(([cx, cy, r]) => {
      ctx.fillStyle = 'rgba(65, 26, 8, 0.34)';
      ctx.beginPath();
      ctx.arc(def.x + cx, def.y + cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 212, 165, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(def.x + cx, def.y + cy, r, 0.3, Math.PI * 1.1);
      ctx.stroke();
    });
  } else if (def.id === 'thalassa') {
    // Polar ice cap + luminous turquoise currents + wispy cloud arcs.
    ctx.fillStyle = 'rgba(232, 255, 252, 0.48)';
    ctx.beginPath();
    ctx.ellipse(def.x - 4, def.y - def.radius + 5, def.radius * 0.56, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 255, 252, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(def.x - 5, def.y + 4, def.radius * 0.55, 0.3, 2.3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(180, 250, 240, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(def.x + 8, def.y - 4, def.radius * 0.42, 3.2, 5.5);
    ctx.stroke();
  } else if (def.id === 'nivea') {
    // Glacial facets, icy fracture veins, and crystalline glints.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.moveTo(def.x - def.radius, def.y - 6);
    ctx.lineTo(def.x - 4, def.y - 14);
    ctx.lineTo(def.x + 12, def.y - 7);
    ctx.lineTo(def.x + def.radius, def.y - 16);
    ctx.lineTo(def.x + def.radius, def.y - def.radius);
    ctx.lineTo(def.x - def.radius, def.y - def.radius);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 244, 255, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(def.x - 14, def.y + 4);
    ctx.lineTo(def.x - 2, def.y - 4);
    ctx.lineTo(def.x + 11, def.y + 8);
    ctx.moveTo(def.x - 2, def.y - 4);
    ctx.lineTo(def.x + 6, def.y - 15);
    ctx.stroke();
    // Crystal sparkle.
    ctx.fillStyle = '#ffffff';
    [[-8, -11, 1.8], [7, -2, 1.4], [-3, 9, 1.3]].forEach(([gx, gy, gr]) => {
      ctx.beginPath();
      ctx.arc(def.x + gx, def.y + gy, gr, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (def.id === 'shroud') {
    // Haunting anomaly vortex with glowing golden-violet relic core.
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    const core = ctx.createRadialGradient(def.x, def.y, 1, def.x, def.y, def.radius * 0.78);
    core.addColorStop(0, `rgba(255, 224, 150, ${0.55 + pulse * 0.35})`);
    core.addColorStop(0.45, `rgba(176, 140, 255, ${0.42 + pulse * 0.22})`);
    core.addColorStop(1, 'rgba(38, 18, 96, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle crescent rim lighting.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(def.x, def.y, def.radius - 0.8, Math.PI * 0.95, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();

  // Zephra's front ring half goes IN FRONT of the sphere.
  if (def.id === 'zephra') {
    drawZephraRingHalf(ctx, def, true);
  }

  // Shroud's counter-rotating relic rune rings outside the sphere.
  if (def.id === 'shroud') {
    ctx.save();
    ctx.translate(def.x, def.y);
    ctx.rotate(t * 0.55);
    ctx.strokeStyle = 'rgba(205, 184, 255, 0.52)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, def.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-t * 1.1);
    ctx.strokeStyle = 'rgba(255, 214, 118, 0.42)';
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, def.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Hover highlight ring.
  if (isHover && world.screen === SCREEN_PLAY) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Survey progress ring when actively scanning.
  if (world.survey && world.survey.worldId === def.id) {
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 227, 212, 0.22)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      def.x,
      def.y,
      def.radius + 10,
      -Math.PI / 2,
      -Math.PI / 2 + world.survey.progress * Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  // Target selection ring.
  if (world.target && world.target.kind === 'world' && world.target.id === def.id) {
    ctx.save();
    ctx.strokeStyle = PALETTE.target;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Crisp non-overlapping label pill.
  const titleText = surveyed ? `✓ ${def.name}` : def.name;
  const subText = `${def.kind} • ${def.resource} +${def.amount}`;
  drawPlanetLabel(ctx, def, titleText, subText, surveyed ? PALETTE.good : PALETTE.text, isHover);
}

function drawHome(ctx, world, t) {
  const { x, y, radius } = HOME;
  const isHover = world.hover.worldId === HOME.id;
  const allSurveyed = surveyedCount(world) === WORLDS.length && world.screen === SCREEN_PLAY;
  const lowFuel = world.fuel < FUEL.lowThreshold && world.screen === SCREEN_PLAY;

  // Beacon halo when returning home or low on fuel.
  if (allSurveyed || lowFuel) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.save();
    ctx.strokeStyle = allSurveyed
      ? `rgba(127, 227, 168, ${0.3 + pulse * 0.45})`
      : `rgba(255, 107, 94, ${0.3 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 22 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Station subtle glow.
  const glow = ctx.createRadialGradient(x, y, 4, x, y, radius * 1.9);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);

  ctx.save();
  // Four docking struts.
  ctx.strokeStyle = '#7e93bc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - radius - 11, y);
  ctx.lineTo(x + radius + 11, y);
  ctx.moveTo(x, y - radius - 10);
  ctx.lineTo(x, y + radius + 10);
  ctx.stroke();

  // Outer habitat ring.
  ctx.fillStyle = '#0c142b';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d3dcf0';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Rotating docking lights.
  for (let i = 0; i < 4; i += 1) {
    const a = t * 0.45 + (i * Math.PI) / 2;
    ctx.fillStyle = '#7fe3d4';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner reactor ring & core.
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (world.target && world.target.kind === 'world' && world.target.id === HOME.id) {
    ctx.save();
    ctx.strokeStyle = PALETTE.target;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const sub = allSurveyed ? 'Dock here to finish!' : 'Home Station • Refuel';
  drawPlanetLabel(ctx, HOME, HOME.name, sub, allSurveyed ? PALETTE.good : PALETTE.text, isHover);
}

function drawParticlesAndEffects(ctx, world) {
  // Deterministic thruster wake particles.
  for (const p of world.particles) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = ratio > 0.5
      ? `rgba(255, 206, 110, ${ratio * 0.78})`
      : `rgba(110, 205, 255, ${ratio * 0.55})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.4 + ratio * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }

  // Discovery rings and floating resource popups.
  for (const e of world.effects) {
    const p = Math.min(1, e.age / e.duration);
    if (e.kind === 'ring') {
      const r = e.startR + (e.endR - e.startR) * (1 - Math.pow(1 - p, 2));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2.4 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'popup') {
      ctx.save();
      ctx.globalAlpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      ctx.textAlign = 'center';
      ctx.font = `800 13px ${FONT}`;
      ctx.fillStyle = e.color;
      ctx.fillText(e.text, e.x, e.y - p * 26);
      ctx.restore();
    }
  }
}

function drawScanBeam(ctx, world, t) {
  if (!world.survey) return;
  const def = worldById(world.survey.worldId);
  if (!def) return;
  const ship = world.ship;
  const ang = Math.atan2(def.y - ship.y, def.x - ship.x);
  const perpX = -Math.sin(ang);
  const perpY = Math.cos(ang);
  const noseX = ship.x + Math.cos(ang) * 14;
  const noseY = ship.y + Math.sin(ang) * 14;
  const spread = def.radius * 0.72;

  ctx.save();
  const grad = ctx.createLinearGradient(noseX, noseY, def.x, def.y);
  grad.addColorStop(0, 'rgba(127, 227, 212, 0.55)');
  grad.addColorStop(0.6, 'rgba(127, 227, 212, 0.20)');
  grad.addColorStop(1, 'rgba(127, 227, 212, 0.04)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(noseX, noseY);
  ctx.lineTo(def.x + perpX * spread, def.y + perpY * spread);
  ctx.lineTo(def.x - perpX * spread, def.y - perpY * spread);
  ctx.closePath();
  ctx.fill();

  // Animated scan pulse arc sweeping along the beam.
  const sweep = (t * 1.4) % 1;
  const sx = noseX + (def.x - noseX) * sweep;
  const sy = noseY + (def.y - noseY) * sweep;
  const sw = spread * sweep;
  ctx.strokeStyle = `rgba(170, 250, 240, ${(1 - sweep) * 0.85})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(sx + perpX * sw, sy + perpY * sw);
  ctx.lineTo(sx - perpX * sw, sy - perpY * sw);
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, world, t) {
  const ship = world.ship;

  // Draw active scan range ring around nearby unsurveyed world.
  const nearby = nearestSurveyableWorld(world);
  const target = targetWorld(world);
  const ringWorld =
    (world.survey && worldById(world.survey.worldId)) ||
    nearby ||
    (target && target.id && target.id !== HOME.id && !world.surveyed.includes(target.id)
      ? worldById(target.id)
      : null);

  if (ringWorld && distance(ship.x, ship.y, ringWorld.x, ringWorld.y) <= SURVEY_RANGE + 36) {
    ctx.save();
    ctx.strokeStyle = world.survey
      ? 'rgba(127, 227, 212, 0.45)'
      : 'rgba(127, 227, 212, 0.28)';
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ringWorld.x, ringWorld.y, SURVEY_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Draw shimmering scan beam behind the ship nose.
  drawScanBeam(ctx, world, t);

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Tapered twin-layer rocket plume in ship's local frame (pointing cleanly aft!).
  if (ship.thrusting) {
    const flick = 11 + Math.sin(t * 36) * 4;
    // Outer amber glow plume.
    const flame = ctx.createLinearGradient(-9, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.96)');
    flame.addColorStop(0.55, 'rgba(255, 146, 56, 0.78)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-8, -4.2);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-8, 4.2);
    ctx.closePath();
    ctx.fill();

    // Hot white-gold inner core.
    ctx.fillStyle = 'rgba(255, 252, 232, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-8, -2.1);
    ctx.lineTo(-11 - flick * 0.55, 0);
    ctx.lineTo(-8, 2.1);
    ctx.closePath();
    ctx.fill();
  }

  // Engine nacelle pods.
  ctx.fillStyle = '#485d87';
  ctx.fillRect(-10.5, -5.8, 5, 2.6);
  ctx.fillRect(-10.5, 3.2, 5, 2.6);

  // Main swept hull (upper lit half + lower shaded half).
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(15.5, 0);
  ctx.lineTo(-8.5, -8.5);
  ctx.lineTo(-5.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.shipShade;
  ctx.beginPath();
  ctx.moveTo(15.5, 0);
  ctx.lineTo(-5.5, 0);
  ctx.lineTo(-8.5, 8.5);
  ctx.closePath();
  ctx.fill();

  // Golden cockpit canopy.
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.ellipse(3.8, 0, 4.2, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Forward sensor tip gleam.
  ctx.fillStyle = '#7fe3d4';
  ctx.beginPath();
  ctx.arc(14.5, 0, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle floating [E] SCAN badge near ship when parked in range and not yet scanning.
  if (world.screen === SCREEN_PLAY && !world.survey && nearby) {
    const pulse = 0.72 + 0.28 * Math.sin(t * 5);
    ctx.save();
    ctx.globalAlpha = pulse;
    const label = `[E] SCAN ${nearby.name}`;
    ctx.font = `800 10.5px ${FONT}`;
    const w = ctx.measureText(label).width + 14;
    const bx = Math.max(12, Math.min(LOG_X - w - 12, ship.x - w / 2));
    const by = ship.y - 28 > TOP_BAR + 10 ? ship.y - 32 : ship.y + 18;
    ctx.fillStyle = 'rgba(10, 26, 40, 0.92)';
    roundRect(ctx, bx, by, w, 20, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.scan;
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + w / 2, by + 13.5);
    ctx.restore();
  }
}

function drawRoute(ctx, world) {
  // Charted discovery route: Meridian Gate -> surveyed sites in order.
  const points = [{ x: HOME.x, y: HOME.y }];
  for (const id of world.surveyed) {
    const def = worldById(id);
    if (def) points.push({ x: def.x, y: def.y });
  }
  if (points.length > 1) {
    ctx.save();
    ctx.strokeStyle = PALETTE.route;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Autopilot vector line to current target.
  const target = targetWorld(world);
  if (target && world.screen === SCREEN_PLAY && !world.survey) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Waypoint diamond if targeting open space.
    if (!target.id) {
      ctx.strokeStyle = PALETTE.target;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 6);
      ctx.lineTo(target.x + 6, target.y);
      ctx.lineTo(target.x, target.y + 6);
      ctx.lineTo(target.x - 6, target.y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStatusBanner(ctx, world, t) {
  if (world.screen !== SCREEN_PLAY) return;
  let text = '';
  let border = '';
  let bg = '';
  let textColor = '';

  if (world.fuel < FUEL.lowThreshold && !world.docked) {
    text = '⚠  LOW FUEL — RETURN TO MERIDIAN GATE TO REFUEL';
    border = PALETTE.fuelLow;
    bg = 'rgba(46, 12, 18, 0.90)';
    textColor = '#ff9b91';
  } else if (surveyedCount(world) === WORLDS.length && !world.docked) {
    text = '★  ALL 5 SITES CHARTED — RETURN TO MERIDIAN GATE TO FINISH';
    border = PALETTE.good;
    bg = 'rgba(10, 36, 28, 0.90)';
    textColor = PALETTE.good;
  }
  if (!text) return;

  const pulse = 0.78 + 0.22 * Math.sin(t * 5);
  ctx.save();
  ctx.font = `800 12px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  const cx = (LOG_X - 8) / 2;
  const x = cx - w / 2;
  const y = TOP_BAR + 8;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, 26, 13);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y + 17);
  ctx.restore();
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, TOP_BAR);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, TOP_BAR + 0.5);
  ctx.lineTo(FIELD.width, TOP_BAR + 0.5);
  ctx.stroke();

  // Brand mark.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('★ STARFALL SURVEY', 14, 29);

  // Resource figures.
  const resources = [
    ['H2O', world.resources.H2O, '#8ef0e2'],
    ['Ti', world.resources.Ti, '#f7be86'],
    ['He-3', world.resources['He-3'], '#d4b8ff'],
    ['Xe', world.resources.Xe, '#eef7ff'],
    ['Relic', world.resources.Relic, '#c9a7ff'],
  ];
  let x = 224;
  ctx.font = `700 12.5px ${FONT}`;
  for (const [label, value, color] of resources) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 5, 23, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = value > 0 ? PALETTE.text : PALETTE.muted;
    const text = `${label} ${value}`;
    ctx.fillText(text, x + 13, 28);
    x += ctx.measureText(text).width + 26;
  }

  // Fuel gauge (clean fixed spacing — zero collision even at 100!).
  const fuelX = 720;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11.5px ${FONT}`;
  ctx.fillText('FUEL', fuelX, 27);

  const barX = fuelX + 38;
  const barW = 132;
  ctx.fillStyle = '#182240';
  roundRect(ctx, barX, 15, barW, 16, 8);
  ctx.fill();

  const fuelW = barW * Math.max(0, Math.min(1, world.fuel / FUEL.max));
  ctx.fillStyle = world.fuel < FUEL.lowThreshold ? PALETTE.fuelLow : PALETTE.fuel;
  if (fuelW > 0) {
    roundRect(ctx, barX, 15, Math.max(fuelW, 8), 16, 8);
    ctx.fill();
  }
  // 25% low-fuel threshold notch.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(barX + barW * 0.25, 16);
  ctx.lineTo(barX + barW * 0.25, 30);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = world.fuel < FUEL.lowThreshold ? PALETTE.fuelLow : PALETTE.text;
  ctx.font = `800 12.5px ${FONT}`;
  ctx.fillText(`${Math.round(world.fuel)}`, barX + barW + 30, 28);

  // Sites & Mission Clock.
  ctx.textAlign = 'left';
  ctx.fillStyle = surveyedCount(world) === WORLDS.length ? PALETTE.good : PALETTE.text;
  ctx.font = `700 12.5px ${FONT}`;
  ctx.fillText(`SITES ${surveyedCount(world)}/5`, 954, 28);

  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`TIME ${formatTime(world.time)}`, 1054, 28);

  // Interactive Mute toggle pill.
  const mb = UI_RECTS.muteBtn;
  const hoverMute = world.hover.button === 'mute';
  ctx.fillStyle = hoverMute ? 'rgba(42, 60, 102, 0.9)' : 'rgba(20, 30, 56, 0.85)';
  roundRect(ctx, mb.x, mb.y, mb.w, mb.h, 6);
  ctx.fill();
  ctx.strokeStyle = hoverMute ? PALETTE.accent : PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = world.muted ? PALETTE.muted : PALETTE.text;
  ctx.font = `700 11.5px ${FONT}`;
  ctx.fillText(world.muted ? 'SFX: OFF' : 'SFX: ON', mb.x + mb.w / 2, mb.y + 17);
}

function drawLog(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, LOG_X, LOG_Y, LOG_W, LOG_H, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Header.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 12.5px ${FONT}`;
  ctx.fillText("CAPTAIN'S LOG", LOG_X + 14, LOG_Y + 23);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(`DAY ${dayOf(world)}`, LOG_X + LOG_W - 14, LOG_Y + 23);

  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(LOG_X + 14, LOG_Y + 32);
  ctx.lineTo(LOG_X + LOG_W - 14, LOG_Y + 32);
  ctx.stroke();

  // Log entries clipped strictly above the telemetry footer so text can never overlap.
  const footerY = LOG_Y + LOG_H - 64;
  ctx.save();
  ctx.beginPath();
  ctx.rect(LOG_X + 4, LOG_Y + 36, LOG_W - 8, footerY - (LOG_Y + 42));
  ctx.clip();

  ctx.textAlign = 'left';
  ctx.font = `12px ${FONT}`;
  const entries = world.log.slice(-5);
  let y = LOG_Y + 51;
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const isNewest = i === entries.length - 1;
    const lines = wrapText(ctx, entry.text, LOG_W - 36);
    const blockH = 14 + lines.length * 14.5;
    if (y + blockH > footerY - 2 && i > 0) break;

    // Subtle left indicator bar.
    ctx.fillStyle = isNewest ? PALETTE.accent : 'rgba(147, 161, 189, 0.35)';
    ctx.fillRect(LOG_X + 14, y - 9, 2.5, blockH - 2);

    ctx.fillStyle = isNewest ? PALETTE.accent : PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(`Day ${entry.day}`, LOG_X + 22, y);

    ctx.fillStyle = isNewest ? PALETTE.text : '#c2cde0';
    ctx.font = `12px ${FONT}`;
    let ly = y + 14.5;
    for (const line of lines) {
      ctx.fillText(line, LOG_X + 22, ly);
      ly += 14.5;
    }
    y = ly + 9;
  }
  ctx.restore();

  // Telemetry footer divider.
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(LOG_X + 14, footerY);
  ctx.lineTo(LOG_X + LOG_W - 14, footerY);
  ctx.stroke();

  // Telemetry footer content.
  ctx.textAlign = 'left';
  const nearby = nearestSurveyableWorld(world);
  if (world.survey) {
    const def = worldById(world.survey.worldId);
    const pct = Math.min(100, Math.floor(world.survey.progress * 100));
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText(`SCANNING ${def.name}… ${pct}%`, LOG_X + 14, footerY + 21);
    ctx.fillStyle = '#182342';
    roundRect(ctx, LOG_X + 14, footerY + 30, LOG_W - 28, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.scan;
    roundRect(ctx, LOG_X + 14, footerY + 30, Math.max(8, (LOG_W - 28) * world.survey.progress), 9, 4.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('Hold position inside the scan ring.', LOG_X + 14, footerY + 53);
  } else if (nearby && world.screen === SCREEN_PLAY) {
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText(`IN RANGE: ${nearby.name}`, LOG_X + 14, footerY + 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `11.5px ${FONT}`;
    ctx.fillText(`Press E / Space or click world to scan`, LOG_X + 14, footerY + 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`Yield: ${nearby.resource} +${nearby.amount} (${nearby.surveySeconds}s scan)`, LOG_X + 14, footerY + 55);
  } else if (world.docked && world.fuel < FUEL.max && world.screen === SCREEN_PLAY) {
    const pct = Math.round((world.fuel / FUEL.max) * 100);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText(`REFUELING AT MERIDIAN GATE… ${pct}%`, LOG_X + 14, footerY + 21);
    ctx.fillStyle = '#182342';
    roundRect(ctx, LOG_X + 14, footerY + 30, LOG_W - 28, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    roundRect(ctx, LOG_X + 14, footerY + 30, (LOG_W - 28) * (world.fuel / FUEL.max), 9, 4.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('Fuel tanks restoring at home dock.', LOG_X + 14, footerY + 53);
  } else if (surveyedCount(world) === WORLDS.length && world.screen === SCREEN_PLAY) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText('ALL 5 SITES CHARTED', LOG_X + 14, footerY + 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `11.5px ${FONT}`;
    ctx.fillText('Dock at Meridian Gate to complete survey.', LOG_X + 14, footerY + 43);
  } else {
    const target = targetWorld(world);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11.5px ${FONT}`;
    ctx.fillText('SENSOR TELEMETRY', LOG_X + 14, footerY + 21);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `12px ${FONT}`;
    if (target && target.id) {
      const def = worldById(target.id);
      const d = Math.round(distance(world.ship.x, world.ship.y, def.x, def.y));
      ctx.fillText(`Course locked: ${def.name} (${d}u)`, LOG_X + 14, footerY + 39);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText(
        def.id === HOME.id
          ? 'Home station — restores fuel to 100.'
          : `Est. fuel ~${estimateFuelTo(world, def)}  •  ${def.resource} +${def.amount}`,
        LOG_X + 14,
        footerY + 54
      );
    } else {
      ctx.fillText('No scan in progress.', LOG_X + 14, footerY + 39);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText('Click any world or press 1–6 to plot course.', LOG_X + 14, footerY + 54);
    }
  }
}

function drawBottomBar(ctx, world) {
  const y = FIELD.height - BOTTOM_BAR;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y, FIELD.width, BOTTOM_BAR);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(FIELD.width, y + 0.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(
    'WASD / Arrows — thrust  •  Click / 1–6 — autopilot  •  E / Space — scan  •  R — restart  •  M — mute',
    14,
    y + 24
  );

  // Right contextual status readout.
  ctx.textAlign = 'right';
  if (world.screen === SCREEN_WIN) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText('SURVEY COMPLETE — Press R or click Fly Again', FIELD.width - 14, y + 24);
    return;
  }
  if (world.screen === SCREEN_FAIL) {
    ctx.fillStyle = PALETTE.fuelLow;
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText('DISTRESS BEACON ACTIVE — Press R to retry', FIELD.width - 14, y + 24);
    return;
  }
  if (world.screen === SCREEN_TITLE) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText('MERIDIAN ON STANDBY — Click or press Enter to launch', FIELD.width - 14, y + 24);
    return;
  }

  const nearby = nearestSurveyableWorld(world);
  const hoverDef = world.hover.worldId ? worldById(world.hover.worldId) : null;
  const target = targetWorld(world);

  if (world.survey) {
    const def = worldById(world.survey.worldId);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText(`SCANNING ${def.name} — hold position…`, FIELD.width - 14, y + 24);
  } else if (hoverDef) {
    const d = Math.round(distance(world.ship.x, world.ship.y, hoverDef.x, hoverDef.y));
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 12.5px ${FONT}`;
    if (hoverDef.id === HOME.id) {
      ctx.fillText(`MERIDIAN GATE — ${d}u — Click to dock & refuel`, FIELD.width - 14, y + 24);
    } else if (world.surveyed.includes(hoverDef.id)) {
      ctx.fillText(`${hoverDef.name} — ${d}u — Already charted ✓`, FIELD.width - 14, y + 24);
    } else if (d <= SURVEY_RANGE) {
      ctx.fillText(`${hoverDef.name} — IN RANGE — Click or press E to scan`, FIELD.width - 14, y + 24);
    } else {
      ctx.fillText(
        `${hoverDef.name} — ${d}u — ~${estimateFuelTo(world, hoverDef)} fuel — ${hoverDef.resource} +${hoverDef.amount}`,
        FIELD.width - 14,
        y + 24
      );
    }
  } else if (nearby) {
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText(`IN RANGE — PRESS E OR SPACE TO SCAN ${nearby.name}`, FIELD.width - 14, y + 24);
  } else if (surveyedCount(world) === WORLDS.length) {
    ctx.fillStyle = PALETTE.good;
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText('ALL 5 SITES CHARTED — RETURN TO MERIDIAN GATE', FIELD.width - 14, y + 24);
  } else if (target && target.id) {
    const def = worldById(target.id);
    const d = Math.round(distance(world.ship.x, world.ship.y, def.x, def.y));
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12.5px ${FONT}`;
    if (def.id === HOME.id) {
      ctx.fillText(
        world.docked ? 'DOCKED AT MERIDIAN GATE — TANKS FULL' : `TARGET MERIDIAN GATE — ${d}u`,
        FIELD.width - 14,
        y + 24
      );
    } else {
      ctx.fillText(`TARGET ${def.name} — ${d}u — ${def.resource}`, FIELD.width - 14, y + 24);
    }
  } else if (world.docked) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12.5px ${FONT}`;
    ctx.fillText(
      world.fuel < FUEL.max ? 'DOCKED AT MERIDIAN GATE — REFUELING' : 'DOCKED AT MERIDIAN GATE — CLICK A WORLD TO FLY',
      FIELD.width - 14,
      y + 24
    );
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Manual flight — coast to save fuel, click a world to autopilot', FIELD.width - 14, y + 24);
  }
}

function drawButton(ctx, rect, label, fill, hoverFill, textColor, isHover) {
  ctx.save();
  ctx.fillStyle = isHover ? hoverFill : fill;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 5.5);
  ctx.restore();
}

function drawModalCard(ctx, x, y, w, h, accentColor) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.62)';
  ctx.fillRect(0, TOP_BAR, FIELD.width, FIELD.height - TOP_BAR - BOTTOM_BAR);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = PALETTE.panelCard;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = PALETTE.panelEdgeHi;
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();

  // Top accent bar clipped cleanly inside card corners.
  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.clip();
  ctx.fillStyle = accentColor;
  ctx.fillRect(x, y, w, 4);
  ctx.restore();
}

function drawTitle(ctx, world) {
  const cx = FIELD.width / 2;
  drawModalCard(ctx, 336, 76, 608, 332, PALETTE.accent);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 42px ${FONT}`;
  ctx.fillText('STARFALL SURVEY', cx, 138);

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('Chart the Halcyon Reach', cx, 169);

  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(376, 187);
  ctx.lineTo(904, 187);
  ctx.stroke();

  ctx.fillStyle = '#c8d4eb';
  ctx.font = `14.5px ${FONT}`;
  ctx.fillText('Five worlds. One tank of fuel. A log full of wonders.', cx, 215);
  ctx.fillText('Survey every site, uncover the hidden signal, then bring the Meridian home.', cx, 237);

  // Controls inset panel.
  ctx.fillStyle = 'rgba(18, 28, 56, 0.78)';
  roundRect(ctx, 362, 257, 556, 62, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 98, 153, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('WASD / Arrows — thrust  •  Click / 1–6 — autopilot  •  E / Space — scan', cx, 282);
  ctx.fillStyle = PALETTE.scan;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Thrust burns fuel — coast to conserve it, and refuel at Meridian Gate.', cx, 305);

  drawButton(
    ctx,
    UI_RECTS.launchBtn,
    '▶  LAUNCH SURVEY  (ENTER)',
    '#e8b74c',
    '#ffd166',
    '#0a1020',
    world.hover.button === 'launch'
  );
}

function drawWin(ctx, world) {
  const cx = FIELD.width / 2;
  const stats = world.winStats || {
    time: world.time,
    fuel: Math.round(world.fuel),
    refuelStops: world.refuelStops,
    rating: { grade: 'A', title: 'Veteran Starfarer' },
    resources: world.resources,
    total: totalResources(world),
  };

  drawModalCard(ctx, 336, 74, 608, 336, PALETTE.good);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.good;
  ctx.font = `800 35px ${FONT}`;
  ctx.fillText('★ SURVEY COMPLETE ★', cx, 126);

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14.5px ${FONT}`;
  ctx.fillText('All five sites charted. The Halcyon Reach is on the map — because of you.', cx, 155);

  // Three clean telemetry stat tiles.
  const tileY = 173;
  const tileH = 66;
  const tileW = 176;
  const gap = 14;
  const startX = cx - (tileW * 3 + gap * 2) / 2;

  const tiles = [
    {
      label: 'MISSION TIME',
      value: formatTime(stats.time),
      sub: `Day ${dayOf(world)} completion`,
      color: PALETTE.text,
    },
    {
      label: 'FUEL REMAINING',
      value: `${stats.fuel} / 100`,
      sub: stats.refuelStops === 0 ? 'Single-tank tour!' : `${stats.refuelStops} refuel stop${stats.refuelStops > 1 ? 's' : ''}`,
      color: PALETTE.fuel,
    },
    {
      label: 'SURVEY RATING',
      value: `RANK ${stats.rating.grade}`,
      sub: stats.rating.title,
      color: PALETTE.accent,
    },
  ];

  tiles.forEach((tile, idx) => {
    const tx = startX + idx * (tileW + gap);
    ctx.fillStyle = 'rgba(18, 28, 56, 0.82)';
    roundRect(ctx, tx, tileY, tileW, tileH, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 98, 153, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText(tile.label, tx + tileW / 2, tileY + 18);
    ctx.fillStyle = tile.color;
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(tile.value, tx + tileW / 2, tileY + 41);
    ctx.fillStyle = '#bcc9e2';
    ctx.font = `500 11px ${FONT}`;
    ctx.fillText(tile.sub, tx + tileW / 2, tileY + 57);
  });

  // Resource haul breakdown bar.
  ctx.fillStyle = 'rgba(18, 28, 56, 0.72)';
  roundRect(ctx, startX, 253, tileW * 3 + gap * 2, 68, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 98, 153, 0.4)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12.5px ${FONT}`;
  ctx.fillText(
    `Water Ice ${stats.resources.H2O}  •  Titanium ${stats.resources.Ti}  •  Helium-3 ${stats.resources['He-3']}  •  Xenocrystals ${stats.resources.Xe}  •  Relic ${stats.resources.Relic}`,
    cx,
    280
  );
  ctx.fillStyle = PALETTE.good;
  ctx.font = `800 14.5px ${FONT}`;
  ctx.fillText(`TOTAL RESOURCES HAULED: ${stats.total}`, cx, 306);

  drawButton(
    ctx,
    UI_RECTS.winReplayBtn,
    '▶  FLY AGAIN  (R)',
    '#57c98a',
    '#7fe3a8',
    '#071510',
    world.hover.button === 'replay'
  );
}

function drawFail(ctx, world) {
  const cx = FIELD.width / 2;
  drawModalCard(ctx, 350, 100, 580, 286, PALETTE.fuelLow);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.fuelLow;
  ctx.font = `800 35px ${FONT}`;
  ctx.fillText('ADRIFT — OUT OF FUEL', cx, 160);

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(world.failReason || 'Fuel tanks ran dry between the stars.', cx, 194);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(
    `Sites charted: ${surveyedCount(world)}/5   •   Mission time: ${formatTime(world.time)}`,
    cx,
    225
  );

  ctx.fillStyle = 'rgba(26, 20, 42, 0.84)';
  roundRect(ctx, 378, 246, 524, 44, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 107, 94, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#e2cad0';
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Tip: pulse thrust and coast to conserve fuel, or refuel at Meridian Gate.', cx, 273);

  drawButton(
    ctx,
    UI_RECTS.failReplayBtn,
    '▶  TRY AGAIN  (R)',
    '#e35d52',
    '#ff7a6e',
    '#140607',
    world.hover.button === 'replay'
  );
}

/** Draw the complete game for the current world state. `t` is animation time. */
export function drawWorld(ctx, world, t) {
  drawBackground(ctx, world, t);
  drawRoute(ctx, world);
  drawHome(ctx, world, t);
  for (const def of WORLDS) drawPlanet(ctx, world, def, t);
  drawParticlesAndEffects(ctx, world);
  drawShip(ctx, world, t);
  drawStatusBanner(ctx, world, t);
  drawTopBar(ctx, world);
  drawLog(ctx, world);
  drawBottomBar(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_WIN) drawWin(ctx, world);
  else if (world.screen === SCREEN_FAIL) drawFail(ctx, world);
}
