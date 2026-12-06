// Starfall Survey — everything the player sees, drawn on one canvas:
// a star map with five worlds worth reaching, the survey ship, the resource
// figures, the captain's log, and the title / win / fail screens.

import { FIELD, WORLDS, HOME, SURVEY_RANGE, PALETTE, FONT } from './config.js';
import { SCREEN_TITLE, SCREEN_WIN, SCREEN_FAIL, formatTime, surveyedCount, totalResources, isRevealed, targetWorld, worldById } from './world.js';

const TOP_BAR = 46;
const BOTTOM_BAR = 40;
const LOG_X = 952;
const LOG_W = 304;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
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
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.spaceEdge);
  grad.addColorStop(1, PALETTE.space);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const neb of world.nebulas) {
    const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    g.addColorStop(0, neb.hue === 'violet' ? PALETTE.nebulaA : PALETTE.nebulaB);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(t * 1.4 + star.tw);
    ctx.globalAlpha = twinkle * (star.layer === 0 ? 0.6 : 1);
    ctx.fillStyle = star.layer === 2 ? PALETTE.star : PALETTE.starDim;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, world, def, t) {
  const revealed = isRevealed(world, def);
  if (!revealed) {
    // An uncharted signal: a faint dashed ghost, nothing more.
    ctx.save();
    ctx.strokeStyle = 'rgba(147, 161, 189, 0.5)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('? ? ?', def.x, def.y + 4);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('UNKNOWN SIGNAL', def.x, def.y - def.radius - 8);
    ctx.restore();
    return;
  }
  const surveyed = world.surveyed.includes(def.id);
  // Glow.
  const glow = ctx.createRadialGradient(def.x, def.y, def.radius * 0.4, def.x, def.y, def.radius * 1.7);
  glow.addColorStop(0, def.colours[1] + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(def.x - def.radius * 2, def.y - def.radius * 2, def.radius * 4, def.radius * 4);
  // Body.
  const body = ctx.createRadialGradient(def.x - def.radius * 0.35, def.y - def.radius * 0.4, def.radius * 0.1, def.x, def.y, def.radius);
  body.addColorStop(0, def.colours[0]);
  body.addColorStop(0.55, def.colours[1]);
  body.addColorStop(1, def.colours[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks per world.
  ctx.save();
  ctx.beginPath();
  ctx.arc(def.x, def.y, def.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  if (def.id === 'zephra') {
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(def.x - def.radius, def.y + i * 13, def.radius * 2, 6);
    }
    // Ring.
    ctx.strokeStyle = 'rgba(238, 241, 245, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(def.x, def.y, def.radius * 1.55, def.radius * 0.36, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (def.id === 'kharos') {
    [[-12, -8, 7], [10, 6, 9], [2, -14, 5], [-4, 12, 6]].forEach(([cx, cy, r]) => {
      ctx.beginPath();
      ctx.arc(def.x + cx, def.y + cy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (def.id === 'thalassa') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(def.x - 6, def.y + 2, def.radius * 0.55, 0.4, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(def.x + 8, def.y - 6, def.radius * 0.4, 3.4, 5.6);
    ctx.stroke();
  } else if (def.id === 'nivea') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(def.x - def.radius, def.y - def.radius * 0.4);
    ctx.lineTo(def.x + def.radius, def.y - def.radius * 0.4);
    ctx.lineTo(def.x + def.radius * 0.6, def.y - def.radius);
    ctx.lineTo(def.x - def.radius * 0.6, def.y - def.radius);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'shroud') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2);
    ctx.fillStyle = `rgba(185, 167, 255, ${0.25 + pulse * 0.3})`;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Survey ring when this world is being scanned.
  if (world.survey && world.survey.worldId === def.id) {
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + 10, -Math.PI / 2, -Math.PI / 2 + world.survey.progress * Math.PI * 2);
    ctx.stroke();
  }
  // Label.
  ctx.textAlign = 'center';
  ctx.fillStyle = surveyed ? PALETTE.good : PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(surveyed ? `✓ ${def.name}` : def.name, def.x, def.y - def.radius - 20);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`${def.kind} — ${def.resource} +${def.amount}`, def.x, def.y - def.radius - 7);
  // Target ring.
  if (world.target && world.target.kind === 'world' && world.target.id === def.id) {
    ctx.strokeStyle = PALETTE.target;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(def.x, def.y, def.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHome(ctx, world) {
  const { x, y, radius } = HOME;
  ctx.save();
  ctx.strokeStyle = '#c8d2e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Docking arms.
  ctx.strokeStyle = '#8fa3c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - radius - 12, y);
  ctx.lineTo(x - radius, y);
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + radius + 12, y);
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(HOME.name, x, y - radius - 20);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('Home Station — refuel here', x, y - radius - 7);
  if (world.target && world.target.kind === 'world' && world.target.id === HOME.id) {
    ctx.strokeStyle = PALETTE.target;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShip(ctx, world, t) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 10 + Math.sin(t * 34) * 4;
    ctx.fillStyle = 'rgba(255, 190, 80, 0.9)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(ship.angle + Math.PI) * 12, Math.sin(ship.angle + Math.PI) * 12);
    ctx.lineTo(Math.cos(ship.angle + Math.PI - 0.35) * (12 + flick), Math.sin(ship.angle + Math.PI - 0.35) * (12 + flick));
    ctx.lineTo(Math.cos(ship.angle + Math.PI + 0.35) * (12 + flick), Math.sin(ship.angle + Math.PI + 0.35) * (12 + flick));
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.angle);
  // Hull: a survey ship you know by silhouette.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a3a5f';
  ctx.fillRect(-11, -2, 4, 4);
  ctx.restore();
  // Survey range hint when a target is near.
  const target = targetWorld(world);
  if (target && target.id && target.id !== HOME.id) {
    const d = Math.hypot(ship.x - target.x, ship.y - target.y);
    if (d <= SURVEY_RANGE + 30) {
      ctx.strokeStyle = 'rgba(127, 227, 212, 0.35)';
      ctx.setLineDash([3, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y, SURVEY_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawRoute(ctx, world) {
  // Charted route: home, then surveyed sites in survey order.
  const points = [{ x: HOME.x, y: HOME.y }];
  for (const id of world.surveyed) {
    const def = worldById(id);
    if (def) points.push({ x: def.x, y: def.y });
  }
  if (points.length > 1) {
    ctx.strokeStyle = PALETTE.route;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 7]);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Autopilot line to the current target.
  const target = targetWorld(world);
  if (target && world.screen === 'play') {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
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
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText('★ STARFALL SURVEY', 14, 29);
  // Resource figures.
  const resources = [
    ['H2O', world.resources['H2O'], '#7fe3d4'],
    ['Ti', world.resources.Ti, '#f2b27a'],
    ['He-3', world.resources['He-3'], '#c9a7f5'],
    ['Xe', world.resources.Xe, '#e8f4ff'],
    ['Relic', world.resources.Relic, '#b9a7ff'],
  ];
  let x = 268;
  ctx.font = `700 13px ${FONT}`;
  for (const [label, value, colour] of resources) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 5, 23, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = value > 0 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(`${label} ${value}`, x + 13, 28);
    x += ctx.measureText(`${label} ${value}`).width + 30;
  }
  // Fuel gauge.
  const fuelX = 800;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('FUEL', fuelX, 28);
  ctx.fillStyle = '#1a2340';
  roundRect(ctx, fuelX + 42, 15, 130, 16, 8);
  ctx.fill();
  const fuelW = 130 * Math.max(0, world.fuel / 100);
  ctx.fillStyle = world.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
  if (fuelW > 0) {
    roundRect(ctx, fuelX + 42, 15, fuelW, 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(`${Math.round(world.fuel)}`, fuelX + 178, 28);
  // Sites + time.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`SITES ${surveyedCount(world)}/5`, 1000, 28);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`TIME ${formatTime(world.time)}`, 1090, 28);
  if (world.fuel < 25 && world.screen === 'play') {
    ctx.fillStyle = PALETTE.fuelLow;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText('⚠ LOW FUEL — RETURN TO MERIDIAN GATE', 1180 - ctx.measureText('⚠ LOW FUEL — RETURN TO MERIDIAN GATE').width, 28);
  }
}

function drawLog(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, LOG_X, TOP_BAR + 8, LOG_W, 372, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText("CAPTAIN'S LOG", LOG_X + 14, TOP_BAR + 30);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(LOG_X + 14, TOP_BAR + 38);
  ctx.lineTo(LOG_X + LOG_W - 14, TOP_BAR + 38);
  ctx.stroke();
  ctx.font = `12.5px ${FONT}`;
  let y = TOP_BAR + 58;
  const entries = world.log.slice(-5);
  for (const entry of entries) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`Day ${entry.day}`, LOG_X + 14, y);
    ctx.fillStyle = PALETTE.text;
    const lines = wrapText(ctx, entry.text.replace(/^Day \d+ — /, ''), LOG_W - 28);
    let ly = y + 15;
    for (const line of lines) {
      ctx.fillText(line, LOG_X + 14, ly);
      ly += 15;
    }
    y = ly + 8;
    if (y > TOP_BAR + 360) break;
  }
  // Survey progress, when active.
  if (world.survey) {
    const def = worldById(world.survey.worldId);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(`SCANNING ${def.name}… ${Math.floor(world.survey.progress * 100)}%`, LOG_X + 14, TOP_BAR + 352);
    ctx.fillStyle = '#1a2340';
    roundRect(ctx, LOG_X + 14, TOP_BAR + 360, LOG_W - 28, 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.scan;
    roundRect(ctx, LOG_X + 14, TOP_BAR + 360, (LOG_W - 28) * world.survey.progress, 8, 4);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('No scan in progress.', LOG_X + 14, TOP_BAR + 352);
  }
}

function drawBottomBar(ctx, world) {
  const y = FIELD.height - BOTTOM_BAR;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y, FIELD.width, BOTTOM_BAR);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(FIELD.width, y + 0.5);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12.5px ${FONT}`;
  ctx.fillText('WASD / Arrows — thrust  •  Click a world — autopilot  •  E / Space — scan  •  R — restart  •  M — mute', 14, y + 25);
  // Target readout.
  const target = targetWorld(world);
  ctx.textAlign = 'right';
  if (world.survey) {
    const def = worldById(world.survey.worldId);
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`SCANNING ${def.name} — hold position…`, FIELD.width - 14, y + 25);
  } else if (target && target.id) {
    const def = worldById(target.id);
    const d = Math.round(Math.hypot(world.ship.x - target.x, world.ship.y - target.y));
    if (def && def.id !== HOME.id && !world.surveyed.includes(def.id)) {
      if (world.arrived) {
        ctx.fillStyle = PALETTE.scan;
        ctx.font = `800 13px ${FONT}`;
        ctx.fillText(`IN RANGE — PRESS E TO SCAN ${def.name}`, FIELD.width - 14, y + 25);
      } else {
        ctx.fillStyle = PALETTE.text;
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText(`TARGET ${def.name} — ${d}u — ${def.resource}`, FIELD.width - 14, y + 25);
      }
    } else if (def && def.id === HOME.id) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(world.docked ? 'DOCKED AT MERIDIAN GATE — REFUELING' : `TARGET MERIDIAN GATE — ${d}u`, FIELD.width - 14, y + 25);
    }
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12.5px ${FONT}`;
    ctx.fillText('No target — click a world to fly there', FIELD.width - 14, y + 25);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, TOP_BAR, FIELD.width, FIELD.height - TOP_BAR - BOTTOM_BAR);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('STARFALL SURVEY', FIELD.width / 2, 158);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Chart the Halcyon Reach', FIELD.width / 2, 192);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Five worlds. One tank of fuel. A log full of wonders.', FIELD.width / 2, 224);
  ctx.fillText('Survey every site, then bring the Meridian home.', FIELD.width / 2, 246);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('WASD / Arrows — thrust   •   Click a world — autopilot   •   E — scan when in range', FIELD.width / 2, 292);
  ctx.fillText('Fuel burns when you thrust. Coast to save it. Meridian Gate refuels you.', FIELD.width / 2, 316);
  const pulse = 0.6 + 0.4 * Math.sin(world.scanPulse * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText('▶  CLICK OR PRESS ENTER TO LAUNCH', FIELD.width / 2, 362);
}

function drawWin(ctx, world) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.78)';
  ctx.fillRect(0, TOP_BAR, FIELD.width, FIELD.height - TOP_BAR - BOTTOM_BAR);
  const stats = world.winStats || { time: world.time, fuel: Math.round(world.fuel), resources: world.resources, total: totalResources(world) };
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.good;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('★ SURVEY COMPLETE ★', FIELD.width / 2, 140);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('All five sites charted. The Halcyon Reach is on the map — because of you.', FIELD.width / 2, 172);
  const lines = [
    `Mission time  ${formatTime(stats.time)}`,
    `Fuel remaining  ${stats.fuel}`,
    `Water Ice ${stats.resources['H2O']}  •  Titanium ${stats.resources.Ti}  •  Helium-3 ${stats.resources['He-3']}  •  Xenocrystals ${stats.resources.Xe}  •  Relic ${stats.resources.Relic}`,
    `Total resources hauled  ${stats.total}`,
  ];
  ctx.font = `600 16px ${FONT}`;
  let y = 214;
  for (const line of lines) {
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(line, FIELD.width / 2, y);
    y += 30;
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('PRESS R TO FLY AGAIN', FIELD.width / 2, y + 18);
}

function drawFail(ctx, world) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.78)';
  ctx.fillRect(0, TOP_BAR, FIELD.width, FIELD.height - TOP_BAR - BOTTOM_BAR);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.fuelLow;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('OUT OF FUEL', FIELD.width / 2, 160);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText(world.failReason || 'Adrift between the stars.', FIELD.width / 2, 196);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Tip: coast between burns, and refuel at Meridian Gate before the long legs.', FIELD.width / 2, 232);
  ctx.fillText('PRESS R TO TRY AGAIN', FIELD.width / 2, 268);
}

/** Draw the whole game for the current world state. `t` is animation time. */
export function drawWorld(ctx, world, t) {
  drawBackground(ctx, world, t);
  drawRoute(ctx, world);
  drawHome(ctx, world);
  for (const def of WORLDS) drawPlanet(ctx, world, def, t);
  drawShip(ctx, world, t);
  drawTopBar(ctx, world);
  drawLog(ctx, world);
  drawBottomBar(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_WIN) drawWin(ctx, world);
  else if (world.screen === SCREEN_FAIL) drawFail(ctx, world);
}
