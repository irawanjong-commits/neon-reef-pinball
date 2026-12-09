// Drawing only: the world's state and the current screen in, pixels out. The 720x960
// table is scaled to fit the window and centred, the margin filled with the deep-sea
// backdrop. Neon strokes use shadowBlur for the glow; the ball leaves a fading light
// trail, and the coral bumpers flash when they are hit. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.
import { BALLS_PER_GAME, BONUS_LANE, FIELD, FLIPPER, FONT, LANE, LAUNCH, PALETTE, ROLLOVERS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 560, top: 150, line: 36, bottom: 76 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatScore(value) {
  return value.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const rushLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glow(color, blur) {
    context.shadowColor = color;
    context.shadowBlur = blur;
  }
  function noGlow() {
    context.shadowBlur = 0;
  }

  function drawBackdrop() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#0a1f4d');
    grad.addColorStop(0.55, '#04122e');
    grad.addColorStop(1, '#020617');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A soft light from the surface, far above the table.
    const light = context.createRadialGradient(360, 60, 10, 360, 60, 420);
    light.addColorStop(0, 'rgba(103, 232, 249, 0.20)');
    light.addColorStop(1, 'rgba(103, 232, 249, 0)');
    context.fillStyle = light;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawBubbles(state) {
    context.fillStyle = 'rgba(125, 211, 252, 0.35)';
    for (const bubble of state.bubbles) {
      const x = bubble.x + Math.sin(bubble.wobble) * 6;
      context.beginPath();
      context.arc(x, bubble.y, bubble.r, 0, Math.PI * 2);
      context.fill();
    }
  }

  function archPoints() {
    const points = [];
    for (let deg = 180; deg >= 0; deg -= 12) {
      const rad = (deg * Math.PI) / 180;
      points.push([360 + 324 * Math.cos(rad), 190 - 140 * Math.sin(rad)]);
    }
    return points;
  }

  function drawWalls() {
    context.lineJoin = 'round';
    context.lineCap = 'round';
    glow(PALETTE.wall, 14);
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(36, 190);
    context.lineTo(36, 780);
    context.lineTo(190, 830);
    context.lineTo(280, 850);
    context.moveTo(440, 850);
    context.lineTo(530, 830);
    context.lineTo(596, 730);
    context.moveTo(684, 884);
    context.lineTo(684, 190);
    context.moveTo(684, 884);
    context.lineTo(636, 884);
    const arch = archPoints();
    context.moveTo(arch[0][0], arch[0][1]);
    for (let i = 1; i < arch.length; i += 1) context.lineTo(arch[i][0], arch[i][1]);
    context.stroke();
    noGlow();
    // The plunger lane divider and the bonus lane wall, dimmer.
    glow(PALETTE.wallDim, 8);
    context.strokeStyle = PALETTE.wallDim;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(LANE.x, 170);
    context.lineTo(LANE.x, 640);
    context.lineTo(596, 730);
    context.moveTo(96, 150);
    context.lineTo(96, 620);
    context.stroke();
    noGlow();
    // Drain posts at the flipper pivots.
    for (const px of [280, 440]) {
      glow(PALETTE.wall, 10);
      context.fillStyle = PALETTE.panel;
      context.beginPath();
      context.arc(px, 850, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.wall;
      context.lineWidth = 2;
      context.stroke();
      noGlow();
    }
  }

  function drawRamps() {
    for (const [centreX, color] of [[240, '#ff2e88'], [480, '#22e6ff']]) {
      context.lineCap = 'round';
      glow(color, 16);
      context.strokeStyle = color;
      context.lineWidth = 9;
      context.beginPath();
      for (let deg = 200; deg <= 340; deg += 10) {
        const rad = (deg * Math.PI) / 180;
        const x = centreX + 110 * Math.cos(rad);
        const y = 440 + 110 * Math.sin(rad);
        if (deg === 200) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      noGlow();
      // The crest light: bright when the ball just crossed it.
      context.fillStyle = color;
      context.beginPath();
      context.arc(centreX, 330, 6, 0, Math.PI * 2);
      context.fill();
    }
    text('RAMP 500', 240, 268, 15, PALETTE.muted, 'center');
    text('RAMP 500', 480, 268, 15, PALETTE.muted, 'center');
  }

  function drawBonusLane() {
    // The narrow lane's mouth and its sensor light.
    glow(PALETTE.coralGold, 10);
    context.strokeStyle = PALETTE.coralGold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(52, 150);
    context.lineTo(52, 620);
    context.stroke();
    noGlow();
    context.fillStyle = PALETTE.coralGold;
    context.beginPath();
    context.arc(BONUS_LANE.x0 + 22, BONUS_LANE.sensorY, 8, 0, Math.PI * 2);
    context.fill();
    text('BONUS 1000', 74, 640, 13, PALETTE.coralGold, 'center');
  }

  function drawRollovers(state) {
    for (const roll of state.rollovers) {
      glow(roll.lit ? PALETTE.gold : PALETTE.dim, roll.lit ? 14 : 4);
      context.fillStyle = roll.lit ? PALETTE.gold : '#1e293b';
      context.beginPath();
      context.arc(roll.x, roll.y, roll.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = roll.lit ? '#fef08a' : PALETTE.dim;
      context.lineWidth = 2;
      context.stroke();
      noGlow();
    }
  }

  function drawTargets(state) {
    for (const target of state.targets) {
      const lit = target.lit;
      const flash = target.flash;
      glow(lit || flash > 0 ? PALETTE.gold : PALETTE.coralGreen, lit ? 18 : 6);
      context.fillStyle = lit ? '#fde047' : flash > 0 ? '#fef9c3' : '#052e16';
      context.beginPath();
      context.arc(target.x, target.y, target.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = lit ? '#fef08a' : PALETTE.coralGreen;
      context.lineWidth = 2.5;
      context.stroke();
      noGlow();
      text(target.letter, target.x, target.y + 6, 18, lit ? '#422006' : PALETTE.coralGreen, 'center', true);
    }
    text('LIGHT R-E-F FOR REEF RUSH 2x', 360, 540, 15, PALETTE.muted, 'center');
  }

  function drawBumpers(state) {
    for (const bumper of state.bumpers) {
      const flash = bumper.flash;
      // Coral spikes around the rim.
      glow(bumper.color, flash > 0 ? 30 : 16);
      context.fillStyle = bumper.color;
      context.beginPath();
      const spikes = 10;
      for (let i = 0; i < spikes; i += 1) {
        const a = (i / spikes) * Math.PI * 2;
        const a2 = ((i + 0.5) / spikes) * Math.PI * 2;
        const rOut = bumper.r + 9 + flash * 5;
        const rIn = bumper.r - 2;
        context.lineTo(bumper.x + Math.cos(a) * rOut, bumper.y + Math.sin(a) * rOut);
        context.lineTo(bumper.x + Math.cos(a2) * rIn, bumper.y + Math.sin(a2) * rIn);
      }
      context.closePath();
      context.fill();
      noGlow();
      // The glowing cap.
      const grad = context.createRadialGradient(
        bumper.x - 8, bumper.y - 10, 2, bumper.x, bumper.y, bumper.r,
      );
      grad.addColorStop(0, flash > 0 ? '#ffffff' : '#fef9c3');
      grad.addColorStop(0.6, bumper.color);
      grad.addColorStop(1, '#7c2d12');
      context.fillStyle = grad;
      context.beginPath();
      context.arc(bumper.x, bumper.y, bumper.r - 2, 0, Math.PI * 2);
      context.fill();
      text('100', bumper.x, bumper.y + 5, 15, '#fff7ed', 'center', true);
    }
  }

  function drawSlings(state) {
    for (const sling of state.slings) {
      const s = sling.mirror ? -1 : 1;
      const x = sling.x;
      const y = sling.y;
      glow(sling.flash > 0 ? '#f0abfc' : PALETTE.coralPink, sling.flash > 0 ? 18 : 8);
      context.fillStyle = sling.flash > 0 ? '#f5d0fe' : '#3b0764';
      context.beginPath();
      context.moveTo(x - 42 * s, y - 42);
      context.lineTo(x + 42 * s, y - 30);
      context.lineTo(x + 6 * s, y + 46);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.coralPink;
      context.lineWidth = 2.5;
      context.stroke();
      noGlow();
    }
  }

  function drawFlippers(state) {
    for (let i = 0; i < state.flippers.length; i += 1) {
      const flipper = state.flippers[i];
      const color = i === 0 ? PALETTE.flipperLeft : PALETTE.flipperRight;
      glow(color, 16);
      context.strokeStyle = color;
      context.lineWidth = 20;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(flipper.pivotX, flipper.pivotY);
      context.lineTo(flipper.tipX, flipper.tipY);
      context.stroke();
      noGlow();
      context.fillStyle = '#f8fafc';
      context.beginPath();
      context.arc(flipper.pivotX, flipper.pivotY, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBall(state) {
    // The fading light trail behind the ball.
    for (let i = state.trail.length - 1; i >= 0; i -= 1) {
      const point = state.trail[i];
      const alpha = (1 - i / state.trail.length) * 0.35;
      context.fillStyle = `rgba(103, 232, 249, ${alpha.toFixed(3)})`;
      context.beginPath();
      context.arc(point.x, point.y, state.ball.r * (1 - i / state.trail.length) * 0.9 + 2, 0, Math.PI * 2);
      context.fill();
    }
    const ball = state.ball;
    glow(PALETTE.ballGlow, 22);
    const grad = context.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, ball.r + 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#e0f2fe');
    grad.addColorStop(1, '#0891b2');
    context.fillStyle = grad;
    context.beginPath();
    context.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    context.fill();
    noGlow();
  }

  function drawPlunger(state) {
    if (!state.ballInLane) return;
    // The power meter beside the lane while the plunger charges.
    const x = 700;
    const y0 = 700;
    const height = 160;
    context.fillStyle = '#0f172a';
    context.fillRect(x - 8, y0, 16, height);
    context.strokeStyle = PALETTE.dim;
    context.lineWidth = 1;
    context.strokeRect(x - 8, y0, 16, height);
    if (state.charging) {
      const filled = height * state.launchPower;
      const grad = context.createLinearGradient(0, y0 + height, 0, y0);
      grad.addColorStop(0, '#39ff88');
      grad.addColorStop(0.6, '#facc15');
      grad.addColorStop(1, '#ff2e88');
      context.fillStyle = grad;
      context.fillRect(x - 8, y0 + height - filled, 16, filled);
    }
    text('HOLD SPACE', 660, 690, 14, PALETTE.muted, 'center');
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    text(scoreLabel(formatScore(state.score)), 24, 18, 30, PALETTE.text, 'left', true);
    // BEST sits under the score, on the left: the Reef Rush badge owns the top centre.
    text(bestLabel(formatScore(best)), 24, 56, 20, PALETTE.muted, 'left');
    // Balls left, as small glowing orbs.
    for (let i = 0; i < BALLS_PER_GAME; i += 1) {
      const x = FIELD.width - 24 - i * 26;
      glow(PALETTE.ballGlow, i < state.ballsLeft ? 10 : 0);
      context.fillStyle = i < state.ballsLeft ? '#e0f2fe' : '#1e293b';
      context.beginPath();
      context.arc(x, 32, 9, 0, Math.PI * 2);
      context.fill();
      noGlow();
    }
    text('BALL', FIELD.width - 24 - BALLS_PER_GAME * 26 - 8, 22, 20, PALETTE.muted, 'right');
    if (state.multiplier > 1) {
      const seconds = Math.ceil(state.rushTime);
      glow(PALETTE.gold, 18);
      context.fillStyle = '#713f12';
      context.beginPath();
      context.arc(360, 62, 52, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.stroke();
      noGlow();
      text('REEF RUSH', 360, 44, 16, PALETTE.gold, 'center', true);
      text(rushLabel(`2x · ${seconds}s`), 360, 64, 18, '#fef08a', 'center', true);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(2, 6, 23, 0.82)';
    context.fillRect(x, y, PANEL.width, height);
    glow(PALETTE.wall, 16);
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    noGlow();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 84, 52, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'A neon coral-reef pinball table.',
    'Bumpers 100 · Ramps 500 · Bonus lane 1000',
    'Light R-E-F for Reef Rush 2x · Extra ball at 50,000',
    'Z / ← left flipper · / / → right flipper',
    'Hold Space to launch · P pause · M mute',
    '',
  ];
  const PAUSED_LINES = ['The reef will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the table, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    drawBubbles(state);
    drawWalls();
    drawRamps();
    drawBonusLane();
    drawRollovers(state);
    drawTargets(state);
    drawBumpers(state);
    drawSlings(state);
    drawFlippers(state);
    drawBall(state);
    drawPlunger(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(formatScore(best));
      drawPanel('NEON REEF', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `Final score ${formatScore(state.score)}`;
      OVER_LINES[1] = bestLabel(formatScore(best));
      drawPanel('Game over', OVER_LINES, 'Press Space to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
