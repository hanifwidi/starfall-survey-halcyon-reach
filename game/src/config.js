// Starfall Survey — every tuning number, colour and world fact in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 480 };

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
  /** Start docked just clear of Meridian Gate. */
  startX: 148,
  startY: 240,
};

export const FUEL = {
  start: 100,
  max: 100,
  /** Fuel burned per second of full thrust. */
  thrustPerSecond: 5.0,
  /** Fuel burned per second while a survey runs. */
  surveyPerSecond: 0.8,
  /** Fuel restored per second while docked at Meridian Gate. */
  refuelPerSecond: 45,
  /** Distance from the Gate's centre inside which the ship is docked. */
  dockRange: 72,
};

/** How close the ship must be to a world's centre to survey it. */
export const SURVEY_RANGE = 78;

/**
 * The five survey sites. Order is the order a good route visits them;
 * the Shroud stays an "unknown signal" until three sites are surveyed.
 * yield: { resource, amount } collected when its survey completes.
 */
export const WORLDS = [
  {
    id: 'thalassa',
    name: 'THALASSA',
    kind: 'Ocean Moon',
    x: 330,
    y: 118,
    radius: 30,
    colours: ['#7fe3d4', '#2a9d8f', '#136f63'],
    resource: 'Water Ice',
    resourceShort: 'H2O',
    amount: 40,
    surveySeconds: 3,
    blurb: 'Subsurface ocean detected. Ice cores rich in volatiles.',
  },
  {
    id: 'kharos',
    name: 'KHAROS',
    kind: 'Desert Planet',
    x: 430,
    y: 332,
    radius: 34,
    colours: ['#f2b27a', '#d97b3f', '#8a4a1f'],
    resource: 'Titanium',
    resourceShort: 'Ti',
    amount: 35,
    surveySeconds: 4,
    blurb: 'Dune seas hide shallow titanium veins. Easy digging.',
  },
  {
    id: 'zephra',
    name: 'ZEPHRA',
    kind: 'Gas Giant',
    x: 648,
    y: 132,
    radius: 40,
    colours: ['#c9a7f5', '#8a5fd0', '#4d2a86'],
    resource: 'Helium-3',
    resourceShort: 'He-3',
    amount: 45,
    surveySeconds: 4,
    blurb: 'Upper clouds thick with Helium-3. Scoop carefully.',
  },
  {
    id: 'nivea',
    name: 'NIVEA',
    kind: 'Ice World',
    x: 762,
    y: 332,
    radius: 28,
    colours: ['#e8f4ff', '#9fc6e8', '#5d8fb8'],
    resource: 'Xenocrystals',
    resourceShort: 'Xe',
    amount: 30,
    surveySeconds: 5,
    blurb: 'Crystal fields sing on the long-range band. Rare lattice.',
  },
  {
    id: 'shroud',
    name: 'THE SHROUD',
    kind: 'Unknown Signal',
    x: 872,
    y: 205,
    radius: 26,
    colours: ['#b9a7ff', '#7a5cff', '#3d2a99'],
    resource: 'Ancient Relic',
    resourceShort: 'Relic',
    amount: 1,
    surveySeconds: 6,
    blurb: 'Something old is buried in the nebula. It is waiting.',
    hiddenUntilSurveys: 3,
  },
];

export const HOME = {
  id: 'home',
  name: 'MERIDIAN GATE',
  kind: 'Home Station',
  x: 92,
  y: 240,
  radius: 22,
};

export const PALETTE = {
  space: '#070a16',
  spaceEdge: '#0d1330',
  star: '#ffffff',
  starDim: '#8fa3c8',
  nebulaA: 'rgba(122, 92, 255, 0.10)',
  nebulaB: 'rgba(62, 198, 184, 0.08)',
  panel: 'rgba(10, 16, 34, 0.86)',
  panelEdge: '#2a3a5f',
  text: '#eef1f5',
  muted: '#93a1bd',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  fuelLow: '#ff6b5e',
  good: '#7fe3a8',
  ship: '#e8ecf4',
  shipAccent: '#ffd166',
  scan: '#7fe3d4',
  route: 'rgba(238, 241, 245, 0.28)',
  target: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Log lines, newest last; the panel shows the last few. */
export const LOG_MAX = 6;
