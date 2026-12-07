// Floodlit Derby — tuning and team constants. One job: numbers, names, colours.
export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_HALF = 52; // half-width of the goal mouth, in pitch units
export const GOAL_DEPTH = 34;
export const MATCH_SECONDS = 180; // 3:00 on the clock
export const GOAL_CELEBRATION_MS = 2600;
export const RESTART_MS = 1400;

export const TEAMS = [
  {
    key: 'home',
    name: 'Ember Rovers',
    short: 'EMB',
    kit: '#ff6a1a',
    kitDark: '#c24e08',
    trim: '#ffd23e',
    socks: '#1c1c22',
    attacksRight: true,
  },
  {
    key: 'away',
    name: 'Tidebreak United',
    short: 'TDB',
    kit: '#17b8a6',
    kitDark: '#0d7d72',
    trim: '#eaf6ff',
    socks: '#10202e',
    attacksRight: false,
  },
];

export const FORMATION = [
  // role, homeX (0..1 across pitch, from own goal), homeY (0..1 down pitch)
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.22 },
  { role: 'DF', x: 0.24, y: 0.78 },
  { role: 'MF', x: 0.5, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const NUMBERS = [1, 4, 5, 8, 9];

export const TUNING = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 235,
  sprintSpeed: 330,
  aiSpeed: 225,
  gkSpeed: 250,
  accel: 2600,
  friction: 0.9, // player velocity damping per second
  ballFriction: 1.15, // ground friction per second
  ballBounce: 0.55,
  trapRadius: 24,
  kickoffRadius: 60,
  passSpeed: 520,
  passLead: 0.28,
  shootSpeed: 760,
  shootChargeMax: 1.4,
  staminaMax: 100,
  staminaDrain: 34, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  staminaMinSprint: 12,
  pressRadius: 170,
  shootRange: 380,
  aiPassChance: 0.55,
  aiShootChance: 0.8,
};
