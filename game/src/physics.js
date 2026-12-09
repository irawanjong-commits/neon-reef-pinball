// Small geometry helpers for the pinball physics: a ball is a circle, every wall is
// a line segment, and every collision is resolved by pushing the ball out along the
// shortest axis and reflecting its velocity. Nothing here knows about the game.

/** Closest point on segment (ax,ay)-(bx,by) to point (px,py). */
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/**
 * Push a circle out of a segment and bounce it. Returns true when a collision
 * happened. `restitution` 1 keeps the speed, above 1 adds energy (bumpers).
 * `surfaceVx`/`surfaceVy` is the wall's own velocity at the contact point, so a
 * moving flipper can throw the ball.
 */
export function collideSegment(ball, ax, ay, bx, by, restitution, surfaceVx = 0, surfaceVy = 0) {
  const closest = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  let distSq = nx * nx + ny * ny;
  if (distSq >= ball.r * ball.r) return false;
  let dist = Math.sqrt(distSq);
  if (dist === 0) {
    // Dead centre on the segment: push straight up, away from the table.
    nx = 0;
    ny = -1;
    dist = 1;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x = closest.x + nx * ball.r;
  ball.y = closest.y + ny * ball.r;
  const relVx = ball.vx - surfaceVx;
  const relVy = ball.vy - surfaceVy;
  const vn = relVx * nx + relVy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    // Put the wall's own motion back in, so the ball leaves with it.
    ball.vx += surfaceVx;
    ball.vy += surfaceVy;
  }
  return true;
}

/** Push a circle out of a fixed circle and bounce it. Returns true on a hit. */
export function collideCircle(ball, cx, cy, radius, restitution) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.sqrt(nx * nx + ny * ny);
  const minDist = ball.r + radius;
  if (dist >= minDist) return false;
  if (dist === 0) {
    nx = 0;
    ny = -1;
    dist = 1;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

/** True when the point is inside the circle. */
export function insideCircle(x, y, cx, cy, radius) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

/** True when the segment crosses the horizontal line y, between x0 and x1. */
export function crossedLine(x0, y0, x1, y1, y, minX, maxX) {
  if ((y0 < y && y1 >= y) || (y0 > y && y1 <= y)) {
    const t = (y - y0) / (y1 - y0);
    const x = x0 + (x1 - x0) * t;
    return x >= minX && x <= maxX;
  }
  return false;
}
