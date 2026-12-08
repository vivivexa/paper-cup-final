// PAPER CUP FINAL — shared constants: canvas, pitch geometry, paper palette,
// team colours, match timing and the wind model. Every other module reads
// these so the whole diorama stays in one consistent paper world.

export const VIEW = { width: 1280, height: 720 };

// The pitch sheet: a rectangle of pale-green paper glued onto the cream
// table. World coordinates are canvas coordinates, so input, physics and
// rendering all speak the same language.
export const PITCH = {
  left: 76,
  top: 176,
  right: 1204,
  bottom: 624,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

// Goal mouths are centred on each short side; the nets bulge out beyond
// the goal lines like little paper pockets.
export const GOAL = {
  mouthHalf: 60,
  netDepth: 30,
  boxWidth: 132,
  boxHalf: 118,
  spotOffset: 88,
};

export const MATCH = {
  halfSeconds: 60,          // two halves of sixty seconds
  kickoffPause: 1.0,
  goalPause: 2.4,
  halftimePause: 2.2,
  restartPause: 0.7,
};

// Gust cycle: calm, rising, peak, fading — then a fresh direction.
// Strength is 0..1 internally and shown as five paper bars.
export const WIND = {
  calmSeconds: 2.2,
  riseSeconds: 2.0,
  peakSeconds: 3.0,
  fadeSeconds: 2.0,
  peakStrengthMin: 0.45,
  peakStrengthMax: 1.0,
  airAccel: 330,            // px/s^2 on a ball in flight at full strength
  groundFactor: 0.32,       // rolling balls feel a third of the push
  shotFactor: 1.5,          // lofted shots catch the gust hardest
};

export const PLAYER = {
  walkSpeed: 178,
  sprintSpeed: 262,
  aiSpeed: 168,
  aiSprintSpeed: 238,
  keeperSpeed: 210,
  radius: 15,
  dribbleOffset: 17,
  pickupRadius: 20,
  tackleRange: 46,
  tackleCooldown: 0.9,
  staminaDrain: 0.30,       // per second while sprinting
  staminaRegen: 0.16,
  staminaFloor: 0.12,       // below this, sprint is refused
};

export const BALL = {
  radius: 12,               // enlarged ~33% so the ball reads at thumbnail size
  friction: 0.55,           // exponential decay per second on the ground
  passSpeed: 430,
  throughSpeed: 470,
  shotSpeedMin: 400,
  shotSpeedMax: 810,
  shotLoft: 150,            // vertical velocity at full charge
  gravity: 420,
  postBounce: 0.62,
};

// The paper palette: cream stock, brick red, ink blue, chalk white and a
// faded paper green. Nothing neon, nothing night-dark — this is a craft
// table in daylight, deliberately unlike a floodlit stadium.
export const PAPER = {
  table: '#e6d9bd',
  tableDark: '#d9c8a4',
  sheet: '#f3ead8',
  sheetShade: '#e9dcbf',
  pitchLight: '#b3c491',
  pitchDark: '#a4b982',
  pitchEdge: '#8fa56c',
  chalk: '#fdfaf0',
  brick: '#b3402f',
  brickDark: '#8e2f21',
  brickLight: '#cf6a52',
  ink: '#27436e',
  inkDark: '#1b3052',
  inkLight: '#4a6b9e',
  chalkboard: '#2f4f3e',
  chalkboardDark: '#24402f',
  wood: '#8a6544',
  woodDark: '#6f4f33',
  gold: '#d9a441',
  skin: '#e8b98d',
  hairDark: '#3a2a1e',
  shadow: 'rgba(74, 56, 30, 0.28)',
  crowd: ['#b3402f', '#27436e', '#d9a441', '#f3ead8', '#7d9b76', '#cf6a52', '#4a6b9e', '#e8b98d'],
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'CRIMSON',
    short: 'CRI',
    attackDir: 1,           // Crimson attacks the right-hand goal
    jersey: PAPER.brick,
    jerseyDark: PAPER.brickDark,
    shorts: PAPER.sheet,
    socks: PAPER.brick,
    keeperJersey: PAPER.gold,
  },
  away: {
    id: 'away',
    name: 'INDIGO',
    short: 'IND',
    attackDir: -1,          // Indigo attacks the left-hand goal
    jersey: PAPER.ink,
    jerseyDark: PAPER.inkDark,
    shorts: PAPER.sheet,
    socks: PAPER.ink,
    keeperJersey: '#7d9b76',
  },
};

// 5-a-side formations, written as fractions of the pitch so both teams
// mirror cleanly. Roles: GK keeper, DF defender, MF midfield, FW forward.
export const FORMATION = [
  { role: 'GK', num: 1, fx: 0.045, fy: 0.50 },
  { role: 'DF', num: 4, fx: 0.20, fy: 0.30 },
  { role: 'DF', num: 5, fx: 0.20, fy: 0.70 },
  { role: 'MF', num: 8, fx: 0.38, fy: 0.50 },
  { role: 'FW', num: 9, fx: 0.47, fy: 0.42 },
];

/** Deterministic random source so staged screenshots are stable. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angleOf(x, y) {
  return Math.atan2(y, x);
}

/** Wind direction as a unit vector from an angle in radians. */
export function windVector(angle) {
  return { x: Math.cos(angle), y: Math.sin(angle) };
}
