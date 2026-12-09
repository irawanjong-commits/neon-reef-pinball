// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the world's
// own autopilot (flip when the ball drops toward a flipper, launch when it rests),
// so the frame is what a real game looks like and the same seed always gives the
// same frame. The end scene's pilot hesitates on purpose, so the balls drain the
// way a hurried player's do.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 420;

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title: let the attract ball play for a few seconds, then freeze it mid-table.
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, world.autopilot(), false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const hesitant = name === 'end';
  let charge = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    const held = world.autopilot();
    // The end scene's pilot flips far too late: it only reacts once the ball is
    // almost past the flippers, so the balls drain the way a hurried player's do.
    if (hesitant && world.state.ball.y < 845) {
      held[0] = false;
      held[1] = false;
    }
    // Charge the plunger, then release it, exactly as a player holding Space would.
    let launch = false;
    let released = false;
    if (world.state.ballInLane) {
      charge += STEP;
      if (charge >= 0.8) {
        released = true;
        charge = 0;
      } else {
        launch = true;
      }
    }
    const events = world.step(STEP, held, launch, released, false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.ballsLeft <= 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
