// Starfall Survey — every tuning number, color, layout bound, and world fact
// in one place. The playfield is a fixed 1280x480 logical canvas; the renderer
// scales it cleanly to the viewport, so rules never depend on screen size.

export const FIELD = { width: 1280, height: 480 };

export const LAYOUT = {
  topBar: 46,
  bottomBar: 40,
  logX: 954,
  logW: 312,
  logY: 54,
  logH: 378,
  /** Playable star-map bounds so the ship never flies under HUD bars or the log. */
  minX: 24,
  maxX: 932,
  minY: 64,
  maxY: 422,
};

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds of mission time shown as one "day" in the log. */
export const SECONDS_PER_DAY = 24;

export const SHIP = {
  radius: 11,
  accel: 250,
  maxSpeed: 235,
  /** Velocity retained per second of coasting (drift): 1 means no drag. */
  drag: 0.92,
  /** Start docked right beside Meridian Gate, clear of the hub ring. */
  startX: 158,
  startY: 248,
};

export const FUEL = {
  start: 100,
  max: 100,
  /** Fuel burned per second of full thrust. */
  thrustPerSecond: 11.5,
  /** Fuel burned per second while a survey runs. */
  surveyPerSecond: 1.25,
  /** Fuel restored per second while docked at Meridian Gate. */
  refuelPerSecond: 48,
  /** Distance from the Gate's center inside which the ship is docked. */
  dockRange: 74,
  /** Threshold below which the low-fuel alert activates. */
  lowThreshold: 25,
};

/** How close the ship must be to a world's center to survey it. */
export const SURVEY_RANGE = 78;

/**
 * The five survey sites. Layout guarantees every label, target ring, and scan
 * arc clears both the HUD bars and the Captain's Log panel.
 * The Shroud stays an "unknown signal" until three sites are surveyed.
 */
export const WORLDS = [
  {
    id: 'thalassa',
    name: 'THALASSA',
    kind: 'Ocean Moon',
    x: 318,
    y: 148,
    radius: 29,
    labelPos: 'top',
    colors: ['#8ef0e2', '#269e90', '#0e5854'],
    resource: 'Water Ice',
    resourceShort: 'H2O',
    amount: 40,
    surveySeconds: 3,
    blurb: 'Subsurface ocean confirmed. Ice cores gleam with trapped volatiles.',
  },
  {
    id: 'kharos',
    name: 'KHAROS',
    kind: 'Desert Planet',
    x: 416,
    y: 330,
    radius: 33,
    labelPos: 'bottom',
    colors: ['#f7be86', '#d97638', '#7d3e18'],
    resource: 'Titanium',
    resourceShort: 'Ti',
    amount: 35,
    surveySeconds: 4,
    blurb: 'Rust-red dunes conceal shallow titanium veins. Clean extraction.',
  },
  {
    id: 'zephra',
    name: 'ZEPHRA',
    kind: 'Gas Giant',
    x: 612,
    y: 154,
    radius: 36,
    labelPos: 'top',
    colors: ['#d4b8ff', '#865ad1', '#422078'],
    resource: 'Helium-3',
    resourceShort: 'He-3',
    amount: 45,
    surveySeconds: 4,
    blurb: 'Upper cloud bands run rich with Helium-3. Skim scoops full.',
  },
  {
    id: 'nivea',
    name: 'NIVEA',
    kind: 'Ice World',
    x: 716,
    y: 334,
    radius: 27,
    labelPos: 'bottom',
    colors: ['#eef7ff', '#93c2ea', '#4a7ba8'],
    resource: 'Xenocrystals',
    resourceShort: 'Xe',
    amount: 30,
    surveySeconds: 5,
    blurb: 'Crystalline ridges hum on the deep band. Rare resonant lattice.',
  },
  {
    id: 'shroud',
    name: 'THE SHROUD',
    kind: 'Anomaly',
    x: 842,
    y: 218,
    radius: 25,
    labelPos: 'top',
    colors: ['#d0beff', '#7c5cff', '#2d1c7a'],
    resource: 'Ancient Relic',
    resourceShort: 'Relic',
    amount: 1,
    surveySeconds: 6,
    blurb: 'A vaulted beacon hums beneath the veil. Older than our charts.',
    hiddenUntilSurveys: 3,
  },
];

export const HOME = {
  id: 'home',
  name: 'MERIDIAN GATE',
  kind: 'Home Station',
  x: 102,
  y: 248,
  radius: 22,
  labelPos: 'top',
};

export const PALETTE = {
  space: '#060914',
  spaceEdge: '#0e1535',
  star: '#ffffff',
  starWarm: '#ffe6b8',
  starCool: '#cfe3ff',
  starDim: '#8da3ca',
  nebulaA: 'rgba(128, 94, 255, 0.13)',
  nebulaB: 'rgba(56, 204, 190, 0.10)',
  nebulaC: 'rgba(214, 102, 186, 0.08)',
  panel: 'rgba(9, 15, 33, 0.90)',
  panelCard: 'rgba(8, 13, 29, 0.94)',
  panelEdge: '#2c3e68',
  panelEdgeHi: '#486299',
  text: '#f0f3f8',
  muted: '#94a4c2',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  fuelLow: '#ff6b5e',
  good: '#7fe3a8',
  ship: '#ecf0f8',
  shipShade: '#a6b6d4',
  shipAccent: '#ffd166',
  scan: '#7fe3d4',
  route: 'rgba(220, 232, 255, 0.30)',
  target: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Log lines retained in memory; the panel displays the newest ones cleanly. */
export const LOG_MAX = 8;

/** Shared clickable UI hitboxes (logical 1280x480 canvas coordinates). */
export const UI_RECTS = {
  muteBtn: { x: 1184, y: 10, w: 82, h: 26 },
  launchBtn: { x: 490, y: 344, w: 300, h: 42 },
  winReplayBtn: { x: 520, y: 344, w: 240, h: 42 },
  failReplayBtn: { x: 520, y: 318, w: 240, h: 42 },
};
