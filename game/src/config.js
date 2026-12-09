// Neon Reef: every tuning number and colour in one place. The table is a fixed
// 720x960 portrait playfield; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 720, height: 960 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Physics substeps inside one fixed step: the ball moves fast, so it is integrated in slices. */
export const SUBSTEPS = 4;

export const GRAVITY = 1500;
export const BALL_RADIUS = 11;

export const BALLS_PER_GAME = 3;
export const EXTRA_BALL_AT = 50000;
export const RUSH_SECONDS = 20;

export const POINTS = {
  bumper: 100,
  ramp: 500,
  target: 250,
  lane: 1000,
  slingshot: 50,
  rollover: 150,
};

/** The plunger lane on the table's right edge: the ball is launched up it. */
export const LANE = { x: 636, width: 48, topY: 60, exitY: 700 };
export const LAUNCH = { restY: 872, minSpeed: 950, maxSpeed: 2150, chargeSeconds: 1.1 };

export const FLIPPER = {
  length: 78,
  restAngle: 0.62, // radians below horizontal, pointing toward the drain
  upAngle: -0.5, // radians above horizontal when the flipper snaps up
  upSpeed: 26, // radians per second while snapping up
  downSpeed: 9, // radians per second while falling back
  power: 1.15, // extra kick the flipper adds along its surface
};

export const FLIPPER_LEFT = { pivotX: 280, pivotY: 850, mirror: false };
export const FLIPPER_RIGHT = { pivotX: 440, pivotY: 850, mirror: true };

/** Coral bumpers: circles that kick the ball away and light up when hit. */
export const BUMPERS = [
  { x: 180, y: 230, r: 32, color: '#ff2e88', name: 'Pink Coral' },
  { x: 540, y: 230, r: 32, color: '#ff9f1c', name: 'Gold Coral' },
  { x: 360, y: 186, r: 32, color: '#22e6ff', name: 'Blue Coral' },
];

/** The three reef-zone targets: light all three to start Reef Rush. */
export const TARGETS = [
  { x: 216, y: 470, r: 17, letter: 'R' },
  { x: 360, y: 492, r: 17, letter: 'E' },
  { x: 504, y: 470, r: 17, letter: 'F' },
];

/** Slingshots: triangles above the flippers that kick the ball back up. */
export const SLINGS = [
  { x: 150, y: 742, w: 96, h: 74, mirror: false },
  { x: 570, y: 742, w: 96, h: 74, mirror: true },
];

/** The narrow bonus lane down the table's left edge, with a rollover at its foot. */
export const BONUS_LANE = { x0: 52, x1: 96, topY: 150, sensorY: 600, sensorR: 26 };

/** Rollover lights across the top arch: roll through all three for a bonus. */
export const ROLLOVERS = [
  { x: 200, y: 112, r: 15 },
  { x: 360, y: 92, r: 15 },
  { x: 520, y: 112, r: 15 },
];

export const PALETTE = {
  backdrop: '#020617',
  deep: '#04122e',
  panel: '#071a3d',
  wall: '#22e6ff',
  wallDim: '#0e7490',
  coralPink: '#ff2e88',
  coralGold: '#ff9f1c',
  coralBlue: '#22e6ff',
  coralGreen: '#39ff88',
  ball: '#f8fafc',
  ballGlow: '#67e8f9',
  flipperLeft: '#22e6ff',
  flipperRight: '#ff2e88',
  text: '#eef6ff',
  muted: '#7dd3fc',
  dim: '#475569',
  gold: '#facc15',
};

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-reef.best';

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
