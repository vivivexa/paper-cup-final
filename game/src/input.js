// Keyboard and mouse input. The canvas is scaled to the window, so mouse
// coordinates are mapped back into the 1280x720 world before the game
// sees them. One-shot actions (pass, tackle, switch) are queued as flags
// the match loop consumes once per frame.

import { VIEW } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: VIEW.width * 0.7, y: VIEW.height / 2, down: false },
    pressed: {},       // one-shot flags, cleared by consume()
    shotHeld: false,
    shotReleased: false,
    anyGesture: false,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    input.anyGesture = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) {
      if (key === ' ') input.shotHeld = true;
      if (key === 'f') input.pressed.tackle = true;
      if (key === 'x') input.pressed.through = true;
      if (key === 'q' || key === 'e' || key === 'tab') input.pressed.switchPlayer = true;
      if (key === 'enter') input.pressed.confirm = true;
      if (key === 'r') input.pressed.restart = true;
      if (key === 'p' || key === 'escape') input.pressed.pause = true;
      if (key === 'm') input.pressed.mute = true;
    }
    input.keys.add(key);
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    if (key === ' ' && input.shotHeld) {
      input.shotHeld = false;
      input.shotReleased = true;
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toWorld(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    input.anyGesture = true;
    const point = toWorld(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.mouse.down = true;
    if (event.button === 0) input.pressed.pass = true;
    if (event.button === 2) input.pressed.through = true;
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Touch fallback: tap to pass toward the tap, drag to move the marker.
  canvas.addEventListener('touchstart', (event) => {
    input.anyGesture = true;
    const touch = event.changedTouches[0];
    const point = toWorld(touch);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.pressed.pass = true;
    event.preventDefault();
  }, { passive: false });

  /** Current WASD / arrow direction as a unit-ish vector. */
  input.direction = function direction() {
    let x = 0;
    let y = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    return { x, y };
  };

  input.sprinting = function sprinting() {
    return input.keys.has('shift');
  };

  /** Read and clear a one-shot flag. */
  input.consume = function consume(name) {
    const value = Boolean(input.pressed[name]);
    input.pressed[name] = false;
    return value;
  };

  input.consumeShotRelease = function consumeShotRelease() {
    const value = input.shotReleased;
    input.shotReleased = false;
    return value;
  };

  return input;
}
