// The two teams of Garuda Kick. Elang Merah (red/white, quick, short passing)
// attacks right; Komodo Hijau (green/yellow, strong, hard shooting) attacks left.
// Formations are written as fractions of the pitch so they survive any pitch size.

import { PITCH, PLAYER } from './config.js';

export const HOME = {
  id: 'home',
  name: 'ELANG MERAH',
  short: 'ELANG',
  color: '#e63946',
  trim: '#ffffff',
  dark: '#8f1d27',
  // Quick feet, short passes: a touch faster, a touch weaker in the shot.
  speed: 1.06,
  shot: 0.94,
  attackDir: 1,
};

export const AWAY = {
  id: 'away',
  name: 'KOMODO HIJAU',
  short: 'KOMODO',
  color: '#06a35c',
  trim: '#ffd60a',
  dark: '#045c35',
  // Heavy boots: a touch slower, a touch harder in the shot.
  speed: 0.96,
  shot: 1.1,
  attackDir: -1,
};

// 4-a-side: one keeper + three outfielders. Spots are fractions across the pitch
// from the team's own goal (fx) and down it (fy); the away side mirrors them.
const FORMATION = [
  { role: 'GK', number: 1, fx: 0.045, fy: 0.5 },
  { role: 'DF', number: 2, fx: 0.24, fy: 0.28 },
  { role: 'MF', number: 8, fx: 0.42, fy: 0.5 },
  { role: 'FW', number: 10, fx: 0.58, fy: 0.72 },
];

function spotX(team, spot) {
  const fx = team.attackDir === 1 ? spot.fx : 1 - spot.fx;
  return PITCH.x + fx * PITCH.width;
}

function spotY(spot) {
  return PITCH.y + spot.fy * PITCH.height;
}

export function makePlayer(team, spot, index) {
  return {
    team: team.id,
    role: spot.role,
    number: spot.number,
    x: spotX(team, spot),
    y: spotY(spot),
    homeX: spotX(team, spot),
    homeY: spotY(spot),
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    faceX: team.attackDir,
    faceY: 0,
    speed: team.speed,
    shot: team.shot,
    stamina: 100,
    tackleAt: -99,
    stun: 0,
    kickFlash: 0,
    index,
  };
}

export function makeTeam(team) {
  return FORMATION.map((spot, index) => makePlayer(team, spot, index));
}

// Kickoff spots: the forward takes the centre, the rest pull back to their half.
export function kickoffSpots(team) {
  const dir = team.attackDir;
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  return [
    { x: PITCH.x + (dir === 1 ? 52 : PITCH.width - 52), y: cy },
    { x: cx - dir * 190, y: PITCH.y + PITCH.height * 0.26 },
    { x: cx - dir * 150, y: cy + 130 },
    { x: cx - dir * 26, y: cy - 8 },
  ];
}

export function placeKickoff(players, team) {
  const spots = kickoffSpots(team);
  players.forEach((p, i) => {
    p.x = spots[i].x;
    p.y = spots[i].y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = team.attackDir;
    p.faceY = 0;
    p.stun = 0;
    p.stamina = 100;
  });
}
