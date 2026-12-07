// Keyboard + mouse input for Garuda Kick. P1 plays on WASD, P2 on the arrows;
// the menu is clickable too, so a mouse-only player can start a match.
// Every key the game reads is listed here once, as a name the rest of the code uses.

const KEYMAP = {
  // P1 move
  KeyW: 'p1Up',
  KeyA: 'p1Left',
  KeyS: 'p1Down',
  KeyD: 'p1Right',
  // P1 actions
  KeyF: 'p1Pass',
  KeyG: 'p1Shoot',
  KeyC: 'p1Tackle',
  ShiftLeft: 'p1Sprint',
  ShiftRight: 'p1Sprint',
  // P2 move
  ArrowUp: 'p2Up',
  ArrowLeft: 'p2Left',
  ArrowDown: 'p2Down',
  ArrowRight: 'p2Right',
  // P2 actions
  Comma: 'p2Pass',
  Period: 'p2Shoot',
  Slash: 'p2Tackle',
  ControlRight: 'p2Sprint',
  // Shared
  KeyR: 'rematch',
  KeyM: 'mute',
  Enter: 'confirm',
  Space: 'confirm',
  Digit1: 'modeAi',
  Digit2: 'mode2p',
  Escape: 'menu',
};

// Keys that scroll the page if the browser keeps them; the game eats them all.
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, inside: false };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (PREVENT.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(name);
    held.add(name);
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
  });

  return {
    held,
    pressed,
    mouse,
    isDown(name) {
      return held.has(name);
    },
    // True once, on the frame the key went down; the game clears it each step.
    wasPressed(name) {
      return pressed.has(name);
    },
    axis(prefix) {
      const x = (held.has(prefix + 'Right') ? 1 : 0) - (held.has(prefix + 'Left') ? 1 : 0);
      const y = (held.has(prefix + 'Down') ? 1 : 0) - (held.has(prefix + 'Up') ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    endStep() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
