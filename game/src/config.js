// Garuda Kick — Sepak Bola Kampung: every number the game tunes lives here.
// One place to change the feel: pitch size, player speed, ball physics, match length.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits under the scoreboard and above the hint bar. Goals stick out
// left and right of it; the mouth is the only gap in the side walls.
export const PITCH = {
  x: 96,
  y: 132,
  width: 1088,
  height: 508,
  goalDepth: 44,
  goalMouth: 168,
  lineWidth: 4,
};

// Fixed-step simulation: the same seed always replays the same match.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const WIN_SCORE = 3;
export const GOAL_PAUSE = 2.6;
export const KICKOFF_PAUSE = 1.0;

export const PLAYER = {
  radius: 20,
  accel: 1500,
  maxSpeed: 265,
  sprintMult: 1.38,
  friction: 0.86,
  kickPower: 620,
  shootPower: 980,
  passPower: 520,
  tackleRadius: 46,
  tackleCooldown: 0.9,
  switchCooldown: 0.35,
};

export const BALL = {
  radius: 14,
  friction: 0.4,
  wallBounce: 0.62,
  postBounce: 0.8,
  maxSpeed: 1150,
  curve: 26,
};

// Stamina: sprint drains it, a tackle costs a chunk, it comes back when the
// player is not sprinting. A gassed player cannot sprint — build the attack
// instead of chasing the ball forever.
export const STAMINA = {
  max: 100,
  sprintDrain: 26,
  tackleCost: 12,
  regen: 16,
};

export const GOALKEEPER = {
  homeX: 46,
  reactDistance: 300,
  diveSpeed: 430,
  lineY: 0, // filled in by teams.js: the keeper guards the middle of the mouth
};

// Colours: night village pitch under floodlights. Elang Merah attacks right,
// Komodo Hijau attacks left; the two kits must never be confusable at a glance.
export const COLORS = {
  skyTop: '#0a1030',
  skyBottom: '#1c2f5e',
  stand: '#131a33',
  standRoof: '#0c1226',
  crowdA: '#ffd166',
  crowdB: '#ef476f',
  crowdC: '#8ecae6',
  crowdD: '#f8f9fa',
  pitchA: '#2e8b3a',
  pitchB: '#2a7d35',
  pitchLine: 'rgba(255,255,255,0.92)',
  goalFrame: '#f4f6f8',
  goalNet: 'rgba(255,255,255,0.55)',
  ball: '#ffffff',
  ballMark: '#1b1b1b',
  home: '#e63946',
  homeTrim: '#ffffff',
  away: '#06a35c',
  awayTrim: '#ffd60a',
  ring: '#ffd60a',
  board: 'rgba(8,12,28,0.88)',
  boardText: '#ffffff',
  banner: '#ffd60a',
};

// Deterministic crowd: one seeded shuffle of dots, drawn the same every load.
export const CROWD_SEED = 20261207;
