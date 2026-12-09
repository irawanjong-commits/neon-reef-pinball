// Keyboard and pointer input for Neon Reef. Flipper keys are held (Z or ArrowLeft
// for the left flipper, / or ArrowRight for the right one); the plunger charges
// while Space is held and fires on release. One-shot presses (start, pause, mute)
// are queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Clicking or touching the left or right
// half of the table works the matching flipper.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT_KEYS = new Set(['KeyZ', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ArrowRight']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let launchHeld = false;
  let launchReleased = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) {
      left = true;
      event.preventDefault();
    } else if (RIGHT_KEYS.has(event.code)) {
      right = true;
      event.preventDefault();
    } else if (event.code === 'Space') {
      // Space does two jobs: it starts the game from the title or game-over screen
      // (through ACTION_CONFIRM) and it charges the plunger while the ball is in
      // the lane. The loop only acts on the confirm off the title and over screens,
      // so holding Space to launch never restarts a running game.
      if (!event.repeat) {
        launchHeld = true;
        actions |= ACTION_CONFIRM;
      }
      event.preventDefault();
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
    else if (event.code === 'Space') {
      launchHeld = false;
      launchReleased = true;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    launchHeld = false;
  });

  function pressAt(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (clientX - rect.left < rect.width / 2) left = true;
    else right = true;
  }
  function releaseAt(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (clientX - rect.left < rect.width / 2) left = false;
    else right = false;
  }
  canvas.addEventListener('pointerdown', (event) => {
    pressAt(event.clientX);
    // A click also starts the game from the title or game-over screen.
    actions |= ACTION_CONFIRM;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', (event) => releaseAt(event.clientX));
  canvas.addEventListener('pointercancel', (event) => releaseAt(event.clientX));

  return {
    /** [left flipper held, right flipper held] */
    flippers() {
      return [left, right];
    },
    launchHeld() {
      return launchHeld;
    },
    /** True once when Space was released since the last call. */
    takeLaunchReleased() {
      const taken = launchReleased;
      launchReleased = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
