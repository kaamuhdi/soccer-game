// Garuda Kick — the entry point. Boots the canvas, runs the fixed-step loop,
// wires the menu buttons and the keyboard, and hands `?shot=` scenes to the
// screenshot tooling. The loop never trusts the frame rate: it steps the world
// in fixed 1/60 slices and renders once per animation frame.

import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { SCREEN_MENU, SCREEN_OVER, SCREEN_PLAY, makeWorld, resetMatch, stepWorld } from './gameplay.js';
import { driveTeam } from './ai.js';
import { createAudio } from './audio.js';
import { menuButtons, overButtons, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput(canvas);
const audio = createAudio();
let world = makeWorld();
let shotMode = null;

function fitCanvas() {
  // The canvas keeps its 1280x720 logical size; CSS scales it to the window.
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function clickHits(button, mouse) {
  return mouse.x >= button.x && mouse.x <= button.x + button.w
    && mouse.y >= button.y && mouse.y <= button.y + button.h;
}

function startMatch(mode) {
  audio.ensure();
  audio.click();
  resetMatch(world, mode);
  audio.whistle(false);
}

function handleMenuClicks() {
  if (!input.mouse.clicked) return;
  audio.ensure();
  if (world.screen === SCREEN_MENU) {
    for (const b of menuButtons()) {
      if (clickHits(b, input.mouse)) {
        startMatch(b.id === '2p' ? '2p' : 'ai');
        return;
      }
    }
  }
  if (world.screen === SCREEN_OVER) {
    for (const b of overButtons()) {
      if (clickHits(b, input.mouse)) {
        audio.click();
        if (b.id === 'rematch') startMatch(world.mode);
        else {
          world.screen = SCREEN_MENU;
          resetMatch(world, world.mode);
          world.screen = SCREEN_MENU;
        }
        return;
      }
    }
  }
}

function handleKeys() {
  if (input.wasPressed('mute')) {
    world.muted = !world.muted;
    audio.setMuted(world.muted);
  }
  if (world.screen === SCREEN_MENU) {
    if (input.wasPressed('modeAi')) startMatch('ai');
    if (input.wasPressed('mode2p')) startMatch('2p');
  }
  if (world.screen === SCREEN_OVER || world.screen === SCREEN_MENU) {
    if (input.wasPressed('rematch')) startMatch(world.mode);
  }
  if (input.wasPressed('menu') && world.screen === SCREEN_PLAY) {
    world.screen = SCREEN_MENU;
  }
  if (input.wasPressed('confirm') && world.screen === SCREEN_MENU) {
    startMatch('ai');
  }
}

function announce() {
  if (!statusLine) return;
  const clock = `${String(Math.floor(world.timeLeft / 60)).padStart(2, '0')}:${String(Math.ceil(world.timeLeft) % 60).padStart(2, '0')}`;
  statusLine.textContent = world.screen === SCREEN_MENU
    ? 'Garuda Kick, menu utama. Tekan 1 untuk main lawan AI, 2 untuk dua pemain.'
    : `Elang Merah ${world.scoreHome}, Komodo Hijau ${world.scoreAway}, sisa ${clock}.`;
}

let accumulator = 0;
let lastTime = performance.now();
let lastEvents = '';

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (shotMode) {
    // A staged scene does not advance: the screenshot is the frozen frame.
    render(ctx, world, input.mouse);
    requestAnimationFrame(frame);
    return;
  }
  handleMenuClicks();
  handleKeys();
  accumulator += dt;
  while (accumulator >= STEP) {
    const events = stepWorld(world, input, driveTeam);
    void events;
    input.endStep();
    accumulator -= STEP;
  }
  // Sound follows the events the step just raised.
  for (const event of world.events) {
    if (event.type === 'goal') audio.cheer();
    if (event.type === 'fulltime') audio.whistle(true);
    if (event.type === 'kick') audio.kick(false);
    if (event.type === 'tackle') audio.thud();
  }
  const summary = `${world.screen}|${world.scoreHome}-${world.scoreAway}|${Math.ceil(world.timeLeft)}`;
  if (summary !== lastEvents) {
    lastEvents = summary;
    announce();
  }
  render(ctx, world, input.mouse);
  requestAnimationFrame(frame);
}

// A `?shot=` URL stages a frozen scene instead of starting the live game.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  shotMode = shot;
  const staged = stageShot(shot, world);
  world = staged.world;
  document.title = `Garuda Kick — shot ${shot}`;
} else {
  world.screen = SCREEN_MENU;
  resetMatch(world, 'ai');
  world.screen = SCREEN_MENU;
}

// Debug hooks for the headless QA pass (read-only introspection, no gameplay
// effect): the world object and a flag the screenshot tooling waits on.
window.__world = world;
if (shotMode) window.__shotReady = true;

requestAnimationFrame(frame);
