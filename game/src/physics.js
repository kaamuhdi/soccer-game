// Ball and player physics for Garuda Kick: friction, walls, goal posts, and the
// little curve that makes a shot bend. Pure functions over plain state, so the
// deterministic screenshots can step the real game forward from a fixed seed.

import { BALL, PITCH, PLAYER } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    radius: BALL.radius,
    spin: 0,
    // Pseudo-height: a hard shot climbs and falls (see kick/stepBall), so a
    // rising shot reads on a top-down pitch — the shadow stays on the grass.
    z: 0,
    vz: 0,
    lastTouch: null,
    trail: [],
  };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
}

// The goal mouth, in pitch coordinates, for one side. `side` is -1 (left goal)
// or 1 (right goal); the mouth is centred on the pitch's middle line.
export function goalMouth(side) {
  const top = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  return {
    x: side === -1 ? PITCH.x : PITCH.x + PITCH.width,
    top,
    bottom: top + PITCH.goalMouth,
    cy: top + PITCH.goalMouth / 2,
  };
}

// True when the ball's centre crossed fully past the goal line inside the mouth.
export function crossedLine(ball, side) {
  const mouth = goalMouth(side);
  if (ball.y < mouth.top + 2 || ball.y > mouth.bottom - 2) return false;
  return side === -1 ? ball.x < mouth.x - 2 : ball.x > mouth.x + 2;
}

// The two posts of one goal, as circles the ball bounces off.
export function goalPosts(side) {
  const mouth = goalMouth(side);
  return [
    { x: mouth.x, y: mouth.top, r: 6 },
    { x: mouth.x, y: mouth.bottom, r: 6 },
  ];
}

export function stepBall(ball, dt) {
  // The shot climbs, then gravity brings it back to the grass.
  if (ball.vz !== 0 || ball.z > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Spin bends the flight a little; a straight shot stays straight.
  if (ball.spin !== 0) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 40) {
      const px = -ball.vy / speed;
      const py = ball.vx / speed;
      ball.vx += px * ball.spin * BALL.curve * dt;
      ball.vy += py * ball.spin * BALL.curve * dt;
    }
  }
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  clampSpeed(ball);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Top and bottom walls always bounce.
  if (ball.y < PITCH.y + ball.radius) {
    ball.y = PITCH.y + ball.radius;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  }
  if (ball.y > PITCH.y + PITCH.height - ball.radius) {
    ball.y = PITCH.y + PITCH.height - ball.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }
  // Side walls bounce, except through the open mouth of either goal.
  const left = goalMouth(-1);
  const right = goalMouth(1);
  const inLeftMouth = ball.y > left.top && ball.y < left.bottom;
  const inRightMouth = ball.y > right.top && ball.y < right.bottom;
  if (ball.x < PITCH.x + ball.radius && !inLeftMouth) {
    ball.x = PITCH.x + ball.radius;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (ball.x > PITCH.x + PITCH.width - ball.radius && !inRightMouth) {
    ball.x = PITCH.x + PITCH.width - ball.radius;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  // Inside the goal net the ball dies quickly, like it hit the netting, and
  // the net catches it: it cannot leave through the back or the sides.
  if (ball.x < PITCH.x - 6 || ball.x > PITCH.x + PITCH.width + 6) {
    ball.vx *= Math.exp(-6 * dt);
    ball.vy *= Math.exp(-6 * dt);
  }
  for (const side of [-1, 1]) {
    const mouth = goalMouth(side);
    const pastLine = side === -1 ? ball.x < PITCH.x : ball.x > PITCH.x + PITCH.width;
    if (pastLine && ball.y > mouth.top && ball.y < mouth.bottom) {
      const back = side === -1
        ? PITCH.x - PITCH.goalDepth + ball.radius
        : PITCH.x + PITCH.width + PITCH.goalDepth - ball.radius;
      if ((side === -1 && ball.x < back) || (side === 1 && ball.x > back)) {
        ball.x = back;
        ball.vx = -ball.vx * 0.15;
      }
      if (ball.y < mouth.top + ball.radius) ball.y = mouth.top + ball.radius;
      if (ball.y > mouth.bottom - ball.radius) ball.y = mouth.bottom - ball.radius;
    }
  }
  // Posts are round and hard.
  for (const side of [-1, 1]) {
    for (const post of goalPosts(side)) {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const dist = Math.hypot(dx, dy);
      const min = ball.radius + post.r;
      if (dist > 0 && dist < min) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = post.x + nx * min;
        ball.y = post.y + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= (1 + BALL.postBounce) * dot * nx;
          ball.vy -= (1 + BALL.postBounce) * dot * ny;
        }
      }
    }
  }
  // Trail for the render: newest first, capped, only while the ball is moving.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 120) {
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 10) ball.trail.pop();
  } else if (ball.trail.length > 0) {
    ball.trail.pop();
  }
}

// Kick the ball from a player toward a direction, with power and optional bend.
// A hard shot (shoot power) climbs off the grass; passes and tackles stay low.
export function kick(ball, from, dirX, dirY, power, spin = 0) {
  const len = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / len) * power;
  ball.vy = (dirY / len) * power;
  ball.spin = spin;
  if (power >= 850) {
    ball.vz = 280;
  } else {
    ball.vz = 0;
    ball.z = 0;
  }
  ball.lastTouch = from.team;
  ball.x = from.x + (dirX / len) * (from.radius + ball.radius + 2);
  ball.y = from.y + (dirY / len) * (from.radius + ball.radius + 2);
}

export function stepPlayer(player, dt) {
  if (player.stun > 0) player.stun -= dt;
  const drag = Math.exp(-PLAYER.friction * 4 * dt);
  player.vx *= drag;
  player.vy *= drag;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Players stay on the pitch; keepers may step a little into their own goal.
  const margin = player.role === 'GK' ? 30 : 0;
  player.x = Math.min(PITCH.x + PITCH.width + margin, Math.max(PITCH.x - margin, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - player.radius, Math.max(PITCH.y + player.radius, player.y));
  if (player.kickFlash > 0) player.kickFlash -= dt;
}

// Steer a player toward a point at up to `speed`, with smooth acceleration.
export function steer(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const want = Math.min(speed, dist * 6);
  const ax = (dx / dist) * want;
  const ay = (dy / dist) * want;
  player.vx += (ax - player.vx) * Math.min(1, 10 * dt);
  player.vy += (ay - player.vy) * Math.min(1, 10 * dt);
  if (Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12) {
    player.faceX = player.vx / Math.hypot(player.vx, player.vy);
    player.faceY = player.vy / Math.hypot(player.vx, player.vy);
  }
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
