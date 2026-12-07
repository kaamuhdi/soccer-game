// The match itself: kickoff, play, goal, full time. One `World` object holds
// everything; `step` advances it one fixed step, so replays and screenshots run
// the exact same code as a live match.

import { BALL, GOALKEEPER, MATCH_SECONDS, PITCH, PLAYER, STAMINA, STEP, WIN_SCORE, GOAL_PAUSE, KICKOFF_PAUSE } from './config.js';
import { AWAY, HOME, makeTeam, placeKickoff } from './teams.js';
import { crossedLine, distance, goalMouth, kick, makeBall, stepBall, stepPlayer, steer } from './physics.js';
import { mulberry32 } from './random.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;

export function makeWorld(seed = 20261207) {
  const world = {
    seed,
    rng: mulberry32(seed),
    screen: SCREEN_MENU,
    mode: 'ai',
    timeLeft: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    home: makeTeam(HOME),
    away: makeTeam(AWAY),
    ball: makeBall(),
    controlHome: 3,
    controlAway: 3,
    switchAt: 0,
    pause: 0,
    lastScorer: null,
    goalBanner: 0,
    elapsed: 0,
    goalFlash: 0,
    muted: false,
    events: [],
    particles: [],
    crowdWave: 0,
  };
  return world;
}

export function resetMatch(world, mode = 'ai') {
  world.mode = mode;
  world.timeLeft = MATCH_SECONDS;
  world.scoreHome = 0;
  world.scoreAway = 0;
  world.elapsed = 0;
  world.lastScorer = null;
  world.goalBanner = 0;
  world.particles = [];
  world.screen = SCREEN_PLAY;
  world.pause = KICKOFF_PAUSE;
  placeKickoff(world.home, HOME);
  placeKickoff(world.away, AWAY);
  world.ball = makeBall();
  world.controlHome = 3;
  world.controlAway = 3;
  world.switchAt = 0;
}

// The player on `teamPlayers` nearest the ball becomes the controlled one,
// unless the current one still holds it or the switch is on cooldown.
export function nearestPlayer(players, ball) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = distance(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function ballOwner(world) {
  for (const p of [...world.home, ...world.away]) {
    if (distance(p, world.ball) < p.radius + world.ball.radius + 6) return p;
  }
  return null;
}

export { ballOwner };

export function controlledPlayer(world, teamId) {
  return teamId === 'home' ? world.home[world.controlHome] : world.away[world.controlAway];
}

// The player on `teamPlayers` nearest the ball becomes the controlled one,
// unless the current one still holds it or the switch is on cooldown. The
// keeper never takes control: it has its own brain, and handing it the ball
// would freeze the whole team (the keeper's target IS the ball).
function autoSwitch(world) {
  if (world.elapsed - world.switchAt < PLAYER.switchCooldown) return;
  const owner = ballOwner(world);
  for (const [teamId, players] of [['home', world.home], ['away', world.away]]) {
    const key = teamId === 'home' ? 'controlHome' : 'controlAway';
    const current = players[world[key]];
    const field = players.filter((p) => p.role !== 'GK');
    if (owner && owner.team === teamId && owner.role !== 'GK') {
      const idx = players.indexOf(owner);
      if (idx !== world[key]) {
        world[key] = idx;
        world.switchAt = world.elapsed;
      }
      continue;
    }
    const near = nearestPlayer(field, world.ball);
    const nearIdx = players.indexOf(near);
    if (nearIdx !== world[key] && distance(current, world.ball) > distance(near, world.ball) + 30) {
      world[key] = nearIdx;
      world.switchAt = world.elapsed;
    }
  }
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 120,
      life: 0.9 + world.rng() * 0.7,
      age: 0,
      color,
      size: 3 + world.rng() * 5,
    });
  }
}

function celebrateGoal(world, scorerTeam) {
  const mouth = goalMouth(scorerTeam === 'home' ? 1 : -1);
  burst(world, mouth.x, mouth.cy, '#ffd60a', 60, 420);
  burst(world, mouth.x, mouth.cy, scorerTeam === 'home' ? '#e63946' : '#06a35c', 40, 320);
  burst(world, mouth.x, mouth.cy, '#ffffff', 30, 260);
  world.crowdWave = 1;
}

export function scoreGoal(world, teamId) {
  if (teamId === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  world.lastScorer = teamId;
  world.screen = SCREEN_GOAL;
  world.pause = GOAL_PAUSE;
  world.goalBanner = GOAL_PAUSE;
  celebrateGoal(world, teamId);
  world.events.push({ type: 'goal', team: teamId, at: world.elapsed });
}

function endMatch(world) {
  world.screen = SCREEN_OVER;
  world.particles = [];
  world.events.push({ type: 'fulltime', at: world.elapsed });
  const winner = world.scoreHome === world.scoreAway ? null : world.scoreHome > world.scoreAway ? 'home' : 'away';
  if (winner) {
    const mouth = goalMouth(winner === 'home' ? 1 : -1);
    burst(world, mouth.x, mouth.cy, '#ffd60a', 80, 480);
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.age += dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life && p.y < 720);
  if (world.crowdWave > 0) world.crowdWave = Math.max(0, world.crowdWave - dt * 0.4);
  if (world.goalBanner > 0) world.goalBanner -= dt;
}

// A human (or the AI driver) asks the controlled player of `teamId` to move,
// pass, shoot or tackle. Returns true when a kick happened.
export function controlTeam(world, teamId, move, pass, shoot, tackle, sprint) {
  const players = teamId === 'home' ? world.home : world.away;
  const player = controlledPlayer(world, teamId);
  if (player.stun > 0) return false;
  // Sprint costs stamina; a gassed player runs at normal pace until it
  // comes back. A tackle costs a chunk the moment it is attempted.
  const sprinting = sprint && player.stamina > 0;
  if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * STEP);
  else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * STEP);
  const speed = PLAYER.maxSpeed * player.speed * (sprinting ? PLAYER.sprintMult : 1);
  player.vx += move.x * PLAYER.accel * STEP * (sprinting ? 1.25 : 1);
  player.vy += move.y * PLAYER.accel * STEP * (sprinting ? 1.25 : 1);
  const v = Math.hypot(player.vx, player.vy);
  if (v > speed) {
    player.vx = (player.vx / v) * speed;
    player.vy = (player.vy / v) * speed;
  }
  if (move.x !== 0 || move.y !== 0) {
    player.faceX = move.x;
    player.faceY = move.y;
    const len = Math.hypot(move.x, move.y);
    player.faceX /= len;
    player.faceY /= len;
  }
  const owner = ballOwner(world);
  const hasBall = owner === player;
  if (pass && hasBall) {
    doPass(world, player, players);
    return true;
  }
  if (shoot && hasBall) {
    doShoot(world, player);
    return true;
  }
  if (tackle && world.elapsed - player.tackleAt > PLAYER.tackleCooldown) {
    player.tackleAt = world.elapsed;
    player.stamina = Math.max(0, player.stamina - STAMINA.tackleCost);
    doTackle(world, player);
  }
  return false;
}

function doPass(world, player, mates) {
  // Pass to the mate most ahead of the passer, in the direction the passer faces.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const ahead = (dx * player.faceX + dy * player.faceY) / d;
    const score = ahead * 2 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return;
  const dx = best.x - player.x;
  const dy = best.y - player.y;
  kick(world.ball, player, dx, dy, PLAYER.passPower, 0);
  player.kickFlash = 0.18;
  world.events.push({ type: 'kick', at: world.elapsed });
}

function doShoot(world, player) {
  const team = player.team === 'home' ? HOME : AWAY;
  const mouth = goalMouth(team.attackDir);
  const aimY = mouth.cy + (world.rng() - 0.5) * (PITCH.goalMouth - 40);
  const dx = mouth.x - player.x;
  const dy = aimY - player.y;
  const power = PLAYER.shootPower * player.shot;
  const bend = (world.rng() - 0.5) * 1.4;
  kick(world.ball, player, dx, dy, power, bend);
  player.kickFlash = 0.22;
  world.events.push({ type: 'kick', at: world.elapsed });
}

function doTackle(world, player) {
  const owner = ballOwner(world);
  if (!owner || owner.team === player.team) return;
  if (distance(player, owner) > PLAYER.tackleRadius + 18) return;
  // A clean slide knocks the ball loose sideways; a late one just bumps the carrier.
  const away = owner.team === 'home' ? AWAY : HOME;
  const dx = world.ball.x - player.x;
  const dy = world.ball.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  kick(world.ball, player, dx / len, dy / len, 380, 0);
  owner.stun = 0.55;
  owner.vx += (dx / len) * 160;
  owner.vy += (dy / len) * 160;
  world.events.push({ type: 'tackle', at: world.elapsed });
  void away;
}

// Keep the ball glued to its owner's feet while dribbling (a soft touch, not a magnet).
// A ball above head height cannot be dribbled — it flies over the carrier.
function dribble(world) {
  const owner = ballOwner(world);
  if (!owner) return;
  if (world.ball.z > 20) return;
  const speed = Math.hypot(world.ball.vx, world.ball.vy);
  if (speed > 420) return;
  const wantX = owner.x + owner.faceX * (owner.radius + world.ball.radius - 2);
  const wantY = owner.y + owner.faceY * (owner.radius + world.ball.radius - 2);
  world.ball.x += (wantX - world.ball.x) * 0.55;
  world.ball.y += (wantY - world.ball.y) * 0.55;
  world.ball.vx = owner.vx * 0.9;
  world.ball.vy = owner.vy * 0.9;
}

export function stepWorld(world, input, aiDrive) {
  world.events = [];
  stepParticles(world, STEP);
  if (world.screen === SCREEN_MENU || world.screen === SCREEN_OVER) {
    // The pitch stays alive behind the overlays: idle players sway to the ball.
    for (const p of [...world.home, ...world.away]) stepPlayer(p, STEP);
    return 0;
  }
  if (world.pause > 0) {
    world.pause -= STEP;
    stepBall(world.ball, STEP);
    for (const p of [...world.home, ...world.away]) stepPlayer(p, STEP);
    if (world.pause <= 0 && world.screen === SCREEN_GOAL) {
      placeKickoff(world.home, HOME);
      placeKickoff(world.away, AWAY);
      world.ball = makeBall();
      world.screen = SCREEN_PLAY;
      world.pause = KICKOFF_PAUSE;
    }
    return 0;
  }

  world.elapsed += STEP;
  world.timeLeft = Math.max(0, MATCH_SECONDS - world.elapsed);
  autoSwitch(world);

  // Human control (P1 always; P2 only in 2-player mode), then the AI drives
  // whichever side has no human on it. `autoBoth` (screenshots) lets the AI
  // drive both sides, so a shot frame is a real match, not a posed still.
  // A human side still gets AI assistance for its keeper and off-ball mates.
  if (world.autoBoth && aiDrive) {
    aiDrive(world, 'home', STEP);
    aiDrive(world, 'away', STEP);
  } else {
    const move1 = input.axis('p1');
    controlTeam(world, 'home', move1, input.wasPressed('p1Pass'), input.wasPressed('p1Shoot'), input.wasPressed('p1Tackle'), input.isDown('p1Sprint'));
    if (aiDrive) aiDrive(world, 'home', STEP, true);
    if (world.mode === '2p') {
      const move2 = input.axis('p2');
      controlTeam(world, 'away', move2, input.wasPressed('p2Pass'), input.wasPressed('p2Shoot'), input.wasPressed('p2Tackle'), input.isDown('p2Sprint'));
      if (aiDrive) aiDrive(world, 'away', STEP, true);
    } else if (aiDrive) {
      aiDrive(world, 'away', STEP);
    }
  }

  for (const p of [...world.home, ...world.away]) stepPlayer(p, STEP);
  dribble(world);
  stepBall(world.ball, STEP);

  // A loose ball touching a player slows into their feet (first touch) —
  // unless it is flying above their head.
  const owner = ballOwner(world);
  if (owner && world.ball.z <= 24) {
    const speed = Math.hypot(world.ball.vx, world.ball.vy);
    if (speed > 460) {
      world.ball.vx *= 0.86;
      world.ball.vy *= 0.86;
    }
  }

  if (crossedLine(world.ball, -1)) {
    scoreGoal(world, 'away');
    return EVENT_GOAL;
  }
  if (crossedLine(world.ball, 1)) {
    scoreGoal(world, 'home');
    return EVENT_GOAL;
  }
  if (world.timeLeft <= 0 || world.scoreHome >= WIN_SCORE || world.scoreAway >= WIN_SCORE) {
    endMatch(world);
    return EVENT_OVER;
  }
  return 0;
}

export { GOALKEEPER };
