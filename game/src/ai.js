// The AI brain for Garuda Kick: one driver per team, called every step for the
// side no human controls. Field players hold a loose formation, chase the ball
// when they are the closest, pass when pressed, shoot when the goal is open;
// the keeper guards the mouth and dives at close shots.

import { PITCH, PLAYER } from './config.js';
import { AWAY, HOME } from './teams.js';
import { ballOwner, controlTeam, controlledPlayer } from './gameplay.js';
import { distance, kick } from './physics.js';

function teamOf(world, teamId) {
  return teamId === 'home' ? HOME : AWAY;
}

function playersOf(world, teamId) {
  return teamId === 'home' ? world.home : world.away;
}

function opponentsOf(world, teamId) {
  return teamId === 'home' ? world.away : world.home;
}

// Where a field player should stand when the ball is elsewhere: their home
// spot, shifted toward the ball so the team keeps its shape but stays involved.
function holdPosition(player, ball, team) {
  const pull = 0.32;
  const tx = player.homeX + (ball.x - player.homeX) * pull;
  const ty = player.homeY + (ball.y - player.homeY) * pull;
  return { x: tx, y: ty };
}

// The keeper's spot: on the line between the ball and the centre of the mouth,
// a step out when the ball is far, glued to the line when it is close.
function keeperSpot(player, ball, team) {
  const goalX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  const t = Math.min(1, distance(player, ball) / 620);
  const out = 34 + t * 70;
  const x = goalX + (team.attackDir === 1 ? out : -out);
  const y = cy + (ball.y - cy) * 0.42;
  return { x, y };
}

function nearestOpponent(player, opponents) {
  let best = null;
  let bestD = Infinity;
  for (const o of opponents) {
    const d = distance(player, o);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { foe: best, dist: bestD };
}

export function driveTeam(world, teamId, dt, assist = false) {
  const team = teamOf(world, teamId);
  const players = playersOf(world, teamId);
  const foes = opponentsOf(world, teamId);
  const ball = world.ball;
  const me = controlledPlayer(world, teamId);

  // The keeper is never the controlled player: it always runs its own brain.
  // It dives at the ball ONLY when the ball threatens its own goal — chasing
  // it across the pitch once froze the whole match in a corner scrum.
  const keeper = players[0];
  const goalX = team.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const ballNearOwnGoal = Math.abs(ball.x - goalX) < 340;
  const kSpot = keeperSpot(keeper, ball, team);
  const kBallD = distance(keeper, ball);
  const dive = kBallD < 240 && ballNearOwnGoal;
  const kTarget = dive ? { x: ball.x, y: ball.y } : kSpot;
  const kSpeed = dive ? 430 : 300;
  keeper.vx += ((kTarget.x - keeper.x) * 6 - keeper.vx) * Math.min(1, 8 * dt);
  keeper.vy += ((kTarget.y - keeper.y) * 6 - keeper.vy) * Math.min(1, 8 * dt);
  const kv = Math.hypot(keeper.vx, keeper.vy);
  if (kv > kSpeed) {
    keeper.vx = (keeper.vx / kv) * kSpeed;
    keeper.vy = (keeper.vy / kv) * kSpeed;
  }
  // A keeper who ends up with the ball punts it upfield at once, so the ball
  // never dies at his feet.
  if (ballOwner(world) === keeper) {
    const mate = players.slice(1).reduce((a, b) => (a.x * team.attackDir > b.x * team.attackDir ? a : b));
    kick(ball, keeper, mate.x - keeper.x, mate.y - keeper.y, PLAYER.passPower + 260, 0);
  }

  // Off-ball mates drift to their holding spots.
  for (let i = 1; i < players.length; i += 1) {
    const p = players[i];
    if (p === me) continue;
    const spot = holdPosition(p, ball, team);
    const dx = spot.x - p.x;
    const dy = spot.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      const sp = PLAYER.maxSpeed * 0.55 * p.speed;
      p.vx += ((dx / d) * sp - p.vx) * Math.min(1, 6 * dt);
      p.vy += ((dy / d) * sp - p.vy) * Math.min(1, 6 * dt);
    }
  }

  // The controlled player: chase the ball, or attack with it. In assist mode
  // (a human owns this side) the driver stops here: the keeper and the mates
  // already moved, the human drives the ball-carrier themself.
  if (assist) return;
  if (!me || me.role === 'GK') return;
  const ballD = distance(me, ball);
  const attackX = team.attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
  const goalCy = PITCH.y + PITCH.height / 2;
  const goalD = Math.hypot(attackX - me.x, goalCy - me.y);
  const { foe, dist: foeD } = nearestOpponent(me, foes);
  const hasBall = ball.lastTouch === teamId && ballD < me.radius + ball.radius + 10
    && Math.hypot(ball.vx, ball.vy) < 430;

  let move = { x: 0, y: 0 };
  let pass = false;
  let shoot = false;
  let tackle = false;

  if (hasBall) {
    // With the ball: run at the goal, pass when a defender closes in, shoot
    // when the angle is good and the keeper is beaten for pace.
    const toGoalX = attackX - me.x;
    const toGoalY = goalCy - me.y;
    const len = Math.hypot(toGoalX, toGoalY) || 1;
    move = { x: toGoalX / len, y: toGoalY / len };
    if (foeD < 74 && world.rng() < 0.5) pass = true;
    if (goalD < 400 && Math.abs(me.y - goalCy) < 160) shoot = true;
    if (goalD < 210) shoot = true;
  } else {
    // Without it: the closest man presses the ball, the rest hold shape.
    const closest = players.slice(1).reduce((a, b) => (distance(a, ball) < distance(b, ball) ? a : b));
    if (me === closest) {
      const dx = ball.x - me.x;
      const dy = ball.y - me.y;
      const len = Math.hypot(dx, dy) || 1;
      // Aim a step ahead of a moving ball to cut it off.
      const lead = 0.25;
      const tx = ball.x + ball.vx * lead;
      const ty = ball.y + ball.vy * lead;
      const tlx = tx - me.x;
      const tly = ty - me.y;
      const tl = Math.hypot(tlx, tly) || 1;
      move = { x: tlx / tl, y: tly / tl };
      if (ballD < PLAYER.tackleRadius + 20 && ball.lastTouch !== teamId) tackle = true;
    } else {
      const spot = holdPosition(me, ball, team);
      const dx = spot.x - me.x;
      const dy = spot.y - me.y;
      const d = Math.hypot(dx, dy);
      if (d > 16) move = { x: dx / d, y: dy / d };
    }
  }

  const sprint = hasBall && goalD < 420 && foeD > 120;
  controlTeam(world, teamId, move, pass, shoot, tackle, sprint);
}
