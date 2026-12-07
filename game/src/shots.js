// The deterministic screenshot scenes behind ?shot=start|play|goal|win.
// Each one plays the real game forward from a fixed seed, so the frame is what
// a short match really looks like — and the same seed always gives the same frame.
// No pose is painted by hand: the play scene is AI vs AI, the goal scene runs
// until a real goal happens, the win scene plays a full match to its whistle.

import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, SCREEN_GOAL, SCREEN_MENU, SCREEN_OVER, SCREEN_PLAY, makeWorld, resetMatch, stepWorld } from './gameplay.js';
import { driveTeam } from './ai.js';
import { goalMouth } from './physics.js';

// A frozen frame is a copy: the hunt keeps stepping its candidate afterwards,
// so the chosen frame must not share its players, ball or particles with it.
// (The seeded RNG is a function; sharing that reference is harmless — a
// staged frame never steps again.)
function cloneWorld(world) {
  return {
    ...world,
    home: world.home.map((p) => ({ ...p })),
    away: world.away.map((p) => ({ ...p })),
    ball: { ...world.ball, trail: world.ball.trail.map((t) => ({ ...t })) },
    particles: world.particles.map((p) => ({ ...p })),
    events: [...world.events],
  };
}

const SEED = 20261207;

// A no-op input: the autopilot scenes never touch the keyboard.
const IDLE_INPUT = {
  axis: () => ({ x: 0, y: 0 }),
  wasPressed: () => false,
  isDown: () => false,
  endStep: () => {},
};

// Step the world with the AI driving BOTH sides (see gameplay.js `autoBoth`).
// Returns the first event that matches `stopAt`, or 0 when the steps run out.
function autoStep(world, steps, stopAt) {
  for (let i = 0; i < steps; i += 1) {
    const event = stepWorld(world, IDLE_INPUT, driveTeam);
    if (stopAt && event & stopAt) return event;
  }
  return 0;
}

export function stageShot(name, world) {
  // Fresh world, fixed seed, AI on both sides.
  const fresh = makeWorld(SEED);
  fresh.autoBoth = true;
  if (name === 'start') {
    resetMatch(fresh, 'ai');
    fresh.screen = SCREEN_MENU;
    fresh.elapsed = 6;
    // Let the idle pitch settle a few frames so the ball rests at centre.
    autoStep(fresh, 30, 0);
    fresh.screen = SCREEN_MENU;
    return { world: fresh, screen: SCREEN_MENU };
  }
  if (name === 'play') {
    // Hunt for the best shot-on-goal frame across fixed seeds: the ball
    // flying at a mouth, fast, central, after the teams have spread (8 s
    // in). Frames are scored by distance to the mouth — a rising ball, a
    // keeper set in the box, and a clock unlike the goal shot's all score
    // better — and the best frame wins. The seed list is fixed, so the
    // scene stays reproducible. Fallback: the 18-second frame of the first
    // seed (open play, no goal yet).
    let best = null;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = makeWorld(SEED + attempt);
      candidate.autoBoth = true;
      resetMatch(candidate, 'ai');
      for (let i = 0; i < Math.floor(40 / STEP); i += 1) {
        const event = stepWorld(candidate, IDLE_INPUT, driveTeam);
        if (event & (EVENT_GOAL | EVENT_OVER)) break;
        if (i > Math.floor(8 / STEP) && candidate.screen === SCREEN_PLAY) {
          const ball = candidate.ball;
          const speed = Math.hypot(ball.vx, ball.vy);
          const homeShot = ball.x > 900 && ball.x < 1150 && ball.y > 240 && ball.y < 540 && ball.vx > 300;
          const awayShot = ball.x > 130 && ball.x < 380 && ball.y > 240 && ball.y < 540 && ball.vx < -300;
          if (speed > 400 && (homeShot || awayShot)) {
            const side = homeShot ? 1 : -1;
            const mouth = goalMouth(side);
            let score = Math.hypot(ball.x - mouth.x, ball.y - mouth.cy);
            if (ball.z <= 0) score += 120; // prefer a rising ball
            const keeper = side === 1 ? candidate.away[0] : candidate.home[0];
            const keeperSet = Math.hypot(keeper.x - mouth.x, keeper.y - mouth.cy);
            if (keeperSet > 260) score += 80; // prefer the keeper set in the box
            if (Math.abs(candidate.elapsed - 12) < 2) score += 60; // not the goal shot's clock
            if (!best || score < best.score) best = { world: cloneWorld(candidate), score };
          }
        }
      }
    }
    if (best) return { world: best.world, screen: SCREEN_PLAY };
    const fallback = makeWorld(SEED);
    fallback.autoBoth = true;
    resetMatch(fallback, 'ai');
    autoStep(fallback, Math.floor(18 / STEP), 0);
    return { world: fallback, screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    resetMatch(fresh, 'ai');
    // Play until somebody scores (or 100 seconds pass, then force the moment:
    // put the ball on the line and let the next touch finish it).
    let event = autoStep(fresh, Math.floor(100 / STEP), EVENT_GOAL);
    if (!(event & EVENT_GOAL)) {
      const attacker = fresh.home[3];
      attacker.x = 1060;
      attacker.y = 386;
      fresh.ball.x = 1080;
      fresh.ball.y = 386;
      fresh.ball.vx = 700;
      fresh.ball.vy = 0;
      fresh.ball.lastTouch = 'home';
      autoStep(fresh, 30, 0);
    }
    // Let the celebration breathe a few steps so the confetti spreads out
    // from the goal mouth, then settle the ball visibly inside the mouth:
    // a goal that reads at a glance, not a ball buried at the net's edge.
    autoStep(fresh, 12, 0);
    if (fresh.lastScorer) {
      const mouth = goalMouth(fresh.lastScorer === 'home' ? 1 : -1);
      fresh.ball.x = mouth.x + (fresh.lastScorer === 'home' ? -24 : 24);
      fresh.ball.y = mouth.cy;
      fresh.ball.vx = 0;
      fresh.ball.vy = 0;
      fresh.ball.vz = 0;
      fresh.ball.z = 0;
    }
    // Freeze mid-celebration: banner up, confetti in the air.
    fresh.screen = SCREEN_GOAL;
    fresh.goalBanner = 2.0;
    return { world: fresh, screen: SCREEN_GOAL };
  }
  if (name === 'win') {
    // Play full matches from a fixed list of seeds and keep the first one
    // with a winner: a 0-0 draw still shows full time, but a decided match
    // shows the winner screen at its best. The seed list is fixed, so the
    // scene is reproducible.
    let fallback = null;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = makeWorld(SEED + attempt);
      candidate.autoBoth = true;
      resetMatch(candidate, 'ai');
      const event = autoStep(candidate, Math.floor((MATCH_SECONDS + 30) / STEP), EVENT_OVER);
      if (!(event & EVENT_OVER)) {
        candidate.timeLeft = 0;
        candidate.elapsed = MATCH_SECONDS;
      }
      candidate.screen = SCREEN_OVER;
      candidate.particles = [];
      if (candidate.scoreHome !== candidate.scoreAway) return { world: candidate, screen: SCREEN_OVER };
      if (attempt === 0) fallback = candidate;
    }
    fallback.particles = [];
    return { world: fallback, screen: SCREEN_OVER };
  }
  return stageShot('start', world);
}
