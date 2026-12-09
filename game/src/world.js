// Neon Reef's rules and state, with no drawing and no browser in it: the ball, the
// two flippers, the coral bumpers, the current ramps, the reef-zone targets, the
// bonus lane, the slingshots and the rollovers. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (sounds, announcements)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the trail the renderer reads.
import {
  BALL_RADIUS,
  BALLS_PER_GAME,
  BONUS_LANE,
  BUMPERS,
  EXTRA_BALL_AT,
  FIELD,
  FLIPPER,
  FLIPPER_LEFT,
  FLIPPER_RIGHT,
  GRAVITY,
  LANE,
  LAUNCH,
  POINTS,
  ROLLOVERS,
  RUSH_SECONDS,
  SLINGS,
  SUBSTEPS,
  TARGETS,
} from './config.js';
import { collideCircle, collideSegment, crossedLine, insideCircle } from './physics.js';

export const EVENT_BUMPER = 1;
export const EVENT_RAMP = 2;
export const EVENT_TARGET = 4;
export const EVENT_LANE = 8;
export const EVENT_SLING = 16;
export const EVENT_ROLLOVER = 32;
export const EVENT_RUSH = 64;
export const EVENT_EXTRA = 128;
export const EVENT_DRAIN = 256;
export const EVENT_OVER = 512;
export const EVENT_LAUNCH = 1024;
export const EVENT_FLIP = 2048;

/** The table's walls as line segments, built once from the layout. */
function buildWalls() {
  const walls = [];
  const add = (ax, ay, bx, by, rest = 0.35) => walls.push({ ax, ay, bx, by, rest });

  // Outer boundary, clockwise from the top of the left wall.
  add(36, 190, 36, 780); // left wall
  add(36, 780, 190, 830); // left lower guide
  add(190, 830, FLIPPER_LEFT.pivotX, FLIPPER_LEFT.pivotY); // to the left flipper
  add(FLIPPER_RIGHT.pivotX, FLIPPER_RIGHT.pivotY, 530, 830); // from the right flipper
  // Right lower guide: from the lane exit down to the right flipper. It must stop at
  // the lane divider, never cross the plunger lane, or a launched ball smashes into
  // its underside and is thrown out of the table.
  add(530, 830, 596, 730);
  add(684, 884, 684, 190); // right wall, down to the lane floor
  add(684, 884, 636, 884); // the plunger lane's floor
  // Top arch: an ellipse from the left wall over the top to the right wall.
  const cx = 360;
  const cy = 190;
  const rx = 324;
  const ry = 140;
  let prevX = 36;
  let prevY = 190;
  for (let deg = 168; deg >= 0; deg -= 12) {
    const rad = (deg * Math.PI) / 180;
    const x = cx + rx * Math.cos(rad);
    const y = cy - ry * Math.sin(rad);
    add(prevX, prevY, x, y);
    prevX = x;
    prevY = y;
  }
  add(prevX, prevY, 684, 190);

  // Plunger lane divider: keeps the launched ball in its lane until the top.
  add(LANE.x, 170, LANE.x, 640);
  add(LANE.x, 640, 596, 730); // angled guide out of the lane

  // Bonus lane inner wall, down the table's left edge.
  add(96, 150, 96, 620);

  // Current ramps: two hills the ball rolls up and over. Each is an arc of segments.
  for (const centreX of [240, 480]) {
    let px = null;
    let py = null;
    for (let deg = 200; deg <= 340; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const x = centreX + 110 * Math.cos(rad);
      const y = 440 + 110 * Math.sin(rad);
      if (px !== null) add(px, py, x, y, 0.4);
      px = x;
      py = y;
    }
  }

  // Slingshot faces: the triangles above the flippers.
  for (const sling of SLINGS) {
    const s = sling.mirror ? -1 : 1;
    const x = sling.x;
    const y = sling.y;
    add(x - 42 * s, y - 42, x + 42 * s, y - 30, 0.5);
    add(x + 42 * s, y - 30, x + 6 * s, y + 46, 0.5);
    add(x + 6 * s, y + 46, x - 42 * s, y - 42, 0.5);
  }
  return walls;
}

const WALLS = buildWalls();

/** The crest of each ramp: rolling over it scores. */
const RAMP_CRESTS = [
  { x: 240, y: 330, r: 30, cooldown: 0 },
  { x: 480, y: 330, r: 30, cooldown: 0 },
];

function makeFlipper(def) {
  return {
    pivotX: def.pivotX,
    pivotY: def.pivotY,
    mirror: def.mirror,
    angle: FLIPPER.restAngle,
    omega: 0,
    tipX: 0,
    tipY: 0,
  };
}

function flipperTip(flipper) {
  const dir = flipper.mirror ? -1 : 1;
  return {
    x: flipper.pivotX + dir * FLIPPER.length * Math.cos(flipper.angle),
    y: flipper.pivotY + FLIPPER.length * Math.sin(flipper.angle),
  };
}

export function createWorld(random) {
  const ball = { x: 660, y: LAUNCH.restY, vx: 0, vy: 0, r: BALL_RADIUS };
  const flippers = [makeFlipper(FLIPPER_LEFT), makeFlipper(FLIPPER_RIGHT)];
  const bumpers = BUMPERS.map((b) => ({ ...b, flash: 0 }));
  const targets = TARGETS.map((t) => ({ ...t, lit: false, flash: 0 }));
  const rollovers = ROLLOVERS.map((r) => ({ ...r, lit: false }));
  const slings = SLINGS.map((s) => ({ ...s, flash: 0, cooldown: 0 }));
  const trail = [];
  for (let i = 0; i < 14; i += 1) trail.push({ x: 0, y: 0 });

  const state = {
    ball,
    flippers,
    bumpers,
    targets,
    rollovers,
    slings,
    trail,
    score: 0,
    ballsLeft: BALLS_PER_GAME,
    ballInLane: true,
    launchPower: 0,
    charging: false,
    multiplier: 1,
    rushTime: 0,
    extraAwarded: false,
    drained: false,
    elapsed: 0,
    bubbles: [],
  };
  for (let i = 0; i < 26; i += 1) {
    state.bubbles.push({
      x: 50 + random() * (FIELD.width - 100),
      y: random() * FIELD.height,
      r: 1 + random() * 3,
      speed: 12 + random() * 26,
      wobble: random() * Math.PI * 2,
    });
  }

  function reset() {
    ball.x = 660;
    ball.y = LAUNCH.restY;
    ball.vx = 0;
    ball.vy = 0;
    for (const f of flippers) {
      f.angle = FLIPPER.restAngle;
      f.omega = 0;
    }
    for (const b of bumpers) b.flash = 0;
    for (const t of targets) {
      t.lit = false;
      t.flash = 0;
    }
    for (const r of rollovers) r.lit = false;
    for (const s of slings) {
      s.flash = 0;
      s.cooldown = 0;
    }
    for (const c of RAMP_CRESTS) c.cooldown = 0;
    state.score = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.ballInLane = true;
    state.launchPower = 0;
    state.charging = false;
    state.multiplier = 1;
    state.rushTime = 0;
    state.extraAwarded = false;
    state.drained = false;
    state.elapsed = 0;
  }

  function addScore(base) {
    state.score += base * state.multiplier;
    if (!state.extraAwarded && state.score >= EXTRA_BALL_AT) {
      state.extraAwarded = true;
      state.ballsLeft += 1;
      return EVENT_EXTRA;
    }
    return 0;
  }

  function startRush() {
    state.multiplier = 2;
    state.rushTime = RUSH_SECONDS;
    for (const t of targets) t.lit = false;
    return EVENT_RUSH;
  }

  function serveBall() {
    ball.x = 660;
    ball.y = LAUNCH.restY;
    ball.vx = 0;
    ball.vy = 0;
    state.ballInLane = true;
    state.launchPower = 0;
    state.charging = false;
    state.drained = false;
  }

  function stepFlipper(flipper, held, dt) {
    const target = held ? FLIPPER.upAngle : FLIPPER.restAngle;
    const speed = held ? FLIPPER.upSpeed : FLIPPER.downSpeed;
    const prev = flipper.angle;
    if (flipper.angle < target) flipper.angle = Math.min(target, flipper.angle + speed * dt);
    else if (flipper.angle > target) flipper.angle = Math.max(target, flipper.angle - speed * dt);
    flipper.omega = (flipper.angle - prev) / dt;
    const tip = flipperTip(flipper);
    flipper.tipX = tip.x;
    flipper.tipY = tip.y;
    // True when the flipper just started snapping up from rest: the flipper's snap.
    return held && prev === FLIPPER.restAngle && flipper.angle < prev;
  }

  function collideFlippers() {
    for (const flipper of flippers) {
      const dir = flipper.mirror ? -1 : 1;
      // Surface velocity at the contact point, from the flipper's rotation.
      const closest = { x: 0, y: 0 };
      const dx = flipper.tipX - flipper.pivotX;
      const dy = flipper.tipY - flipper.pivotY;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq === 0 ? 0 : ((ball.x - flipper.pivotX) * dx + (ball.y - flipper.pivotY) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      closest.x = flipper.pivotX + dx * t;
      closest.y = flipper.pivotY + dy * t;
      const rx = closest.x - flipper.pivotX;
      const ry = closest.y - flipper.pivotY;
      // The surface velocity at the contact point, from the flipper's rotation:
      // d/dt of the tip direction (dir*cos a, sin a) is omega * (-dir*sin a, cos a),
      // scaled by the contact's distance from the pivot and the flipper's power.
      const radius = Math.hypot(rx, ry);
      const usvx = flipper.omega * (-dir * Math.sin(flipper.angle)) * radius * FLIPPER.power;
      const usvy = flipper.omega * Math.cos(flipper.angle) * radius * FLIPPER.power;
      collideSegment(ball, flipper.pivotX, flipper.pivotY, flipper.tipX, flipper.tipY, 0.25, usvx, usvy);
    }
  }

  function stepBall(dt, attract) {
    let events = 0;
    const prevX = ball.x;
    const prevY = ball.y;
    ball.vy += GRAVITY * dt;
    // Cap the speed so a fast ball never tunnels through a wall in one substep.
    const speed = Math.hypot(ball.vx, ball.vy);
    const maxSpeed = 2600;
    if (speed > maxSpeed) {
      ball.vx = (ball.vx / speed) * maxSpeed;
      ball.vy = (ball.vy / speed) * maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    for (const wall of WALLS) collideSegment(ball, wall.ax, wall.ay, wall.bx, wall.by, wall.rest);

    // The plunger lane's floor: the ball rests here until it is launched.
    if (state.ballInLane) {
      if (ball.y > LAUNCH.restY) {
        ball.y = LAUNCH.restY;
        ball.vy = Math.min(0, ball.vy);
        ball.vx = 0;
      }
      if (ball.x < LANE.x + ball.r) ball.x = LANE.x + ball.r;
      if (ball.x > 684 - ball.r) ball.x = 684 - ball.r;
    }

    collideFlippers();

    // Coral bumpers: a hard kick, a flash, and points.
    for (const bumper of bumpers) {
      if (collideCircle(ball, bumper.x, bumper.y, bumper.r, 1.15)) {
        bumper.flash = 1;
        const dx = ball.x - bumper.x;
        const dy = ball.y - bumper.y;
        const d = Math.hypot(dx, dy) || 1;
        ball.vx += (dx / d) * 260;
        ball.vy += (dy / d) * 260;
        events |= EVENT_BUMPER;
        events |= addScore(POINTS.bumper);
      }
      if (bumper.flash > 0) bumper.flash = Math.max(0, bumper.flash - dt * 3);
    }

    // Reef-zone targets: light one per hit; all three start Reef Rush.
    for (const target of targets) {
      if (!target.lit && collideCircle(ball, target.x, target.y, target.r, 0.55)) {
        target.lit = true;
        target.flash = 1;
        events |= EVENT_TARGET;
        events |= addScore(POINTS.target);
        if (targets.every((t) => t.lit)) events |= startRush();
      }
      if (target.flash > 0) target.flash = Math.max(0, target.flash - dt * 2);
    }

    // Slingshots: a kick up the table and a few points.
    for (const sling of slings) {
      const s = sling.mirror ? -1 : 1;
      const ax = sling.x - 42 * s;
      const ay = sling.y - 42;
      const bx = sling.x + 42 * s;
      const by = sling.y - 30;
      const cx = sling.x + 6 * s;
      const cy = sling.y + 46;
      const hit =
        collideSegment(ball, ax, ay, bx, by, 0.6) ||
        collideSegment(ball, bx, by, cx, cy, 0.6) ||
        collideSegment(ball, cx, cy, ax, ay, 0.6);
      if (hit && sling.cooldown <= 0) {
        sling.flash = 1;
        sling.cooldown = 0.18;
        ball.vy -= 240;
        ball.vx += s * 60;
        events |= EVENT_SLING;
        events |= addScore(POINTS.slingshot);
      }
      if (sling.cooldown > 0) sling.cooldown -= dt;
      if (sling.flash > 0) sling.flash = Math.max(0, sling.flash - dt * 3);
    }

    // Ramp crests: rolling over one scores.
    for (const crest of RAMP_CRESTS) {
      if (crest.cooldown > 0) crest.cooldown -= dt;
      else if (insideCircle(ball.x, ball.y, crest.x, crest.y, crest.r + ball.r)) {
        crest.cooldown = 1;
        events |= EVENT_RAMP;
        events |= addScore(POINTS.ramp);
      }
    }

    // Bonus lane sensor: rolling down the narrow left lane scores big.
    if (crossedLine(prevX, prevY, ball.x, ball.y, BONUS_LANE.sensorY, BONUS_LANE.x0, BONUS_LANE.x1)) {
      events |= EVENT_LANE;
      events |= addScore(POINTS.lane);
    }

    // Rollover lights: each one scores; all three together pay a bonus.
    for (const roll of rollovers) {
      if (!roll.lit && insideCircle(ball.x, ball.y, roll.x, roll.y, roll.r + ball.r)) {
        roll.lit = true;
        events |= EVENT_ROLLOVER;
        events |= addScore(POINTS.rollover);
        if (rollovers.every((r) => r.lit)) {
          for (const r of rollovers) r.lit = false;
          events |= addScore(1500);
        }
      }
    }

    // The drain: the ball fell between the flippers. Only count it once per ball:
    // after the last ball the game is over and the ball is parked below the table.
    // In attract mode the ball is simply served again, and no ball is lost.
    if (ball.y - ball.r > FIELD.height && !state.drained) {
      state.drained = true;
      events |= EVENT_DRAIN;
      if (attract) serveBall();
      else {
        state.ballsLeft -= 1;
        if (state.ballsLeft <= 0) events |= EVENT_OVER;
        else serveBall();
      }
    }
    return events;
  }

  /**
   * One fixed step. `flippersHeld` is [left, right]; `launch` is true while Space is
   * held to charge the plunger, and `launchReleased` fires on the key-up. With
   * `attract` set the ball plays itself, never scores and never ends the game.
   */
  function step(dt, flippersHeld, launch, launchReleased, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.rushTime > 0) {
      state.rushTime -= dt;
      if (state.rushTime <= 0) {
        state.multiplier = 1;
        state.rushTime = 0;
      }
    }
    for (const bubble of state.bubbles) {
      bubble.y -= bubble.speed * dt;
      bubble.wobble += dt * 2;
      if (bubble.y < -6) {
        bubble.y = FIELD.height + 6;
        bubble.x = 50 + random() * (FIELD.width - 100);
      }
    }

    // The plunger: hold to charge, release to launch.
    if (state.ballInLane && !attract) {
      if (launch) {
        state.charging = true;
        state.launchPower = Math.min(1, state.launchPower + dt / LAUNCH.chargeSeconds);
      } else if (launchReleased && state.charging) {
        const speed = LAUNCH.minSpeed + (LAUNCH.maxSpeed - LAUNCH.minSpeed) * state.launchPower;
        ball.vy = -speed;
        ball.vx = 0;
        state.ballInLane = false;
        state.charging = false;
        state.launchPower = 0;
        events |= EVENT_LAUNCH;
      } else if (!launch) {
        state.charging = false;
        state.launchPower = 0;
      }
    }

    const sub = dt / SUBSTEPS;
    // Attract mode plays itself: serve a fresh ball up the lane on its own.
    if (attract && state.ballInLane) {
      ball.vy = -(1500 + random() * 450);
      ball.vx = 0;
      state.ballInLane = false;
    }
    for (let i = 0; i < SUBSTEPS; i += 1) {
      if (stepFlipper(flippers[0], flippersHeld[0], sub)) events |= EVENT_FLIP;
      if (stepFlipper(flippers[1], flippersHeld[1], sub)) events |= EVENT_FLIP;
      if (!state.ballInLane || ball.vy !== 0 || !attract) {
        let gained = stepBall(sub, attract);
        if (attract) {
          // Attract mode: the ball never scores.
          gained &= ~(EVENT_DRAIN | EVENT_OVER | EVENT_EXTRA);
        }
        events |= gained;
      } else {
        collideFlippers();
      }
      // Keep the trail behind the ball for the renderer.
      trail.pop();
      trail.unshift({ x: ball.x, y: ball.y });
    }
    if (attract) {
      // The attract ball never keeps a score: reset anything it earned.
      if (state.score !== 0) state.score = 0;
      if (state.multiplier !== 1) {
        state.multiplier = 1;
        state.rushTime = 0;
      }
    }
    return events;
  }

  /** The autopilot for attract mode and staged screenshots: flip when the ball drops. */
  function autopilot() {
    const held = [false, false];
    if (ball.y > 700 && ball.vy > 0) {
      if (ball.x < 360) held[0] = true;
      else held[1] = true;
    }
    return held;
  }

  reset();
  return { state, reset, step, serveBall, autopilot };
}
