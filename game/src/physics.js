// Floodlit Derby — ball and player physics. One job: move things, detect goals.
import { PITCH_W, PITCH_H, GOAL_HALF, GOAL_DEPTH, TUNING } from './config.js';

export function makeBall() {
  return { x: PITCH_W / 2, y: PITCH_H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0, spin: 0 };
}

export function makePlayer(team, slot, formation) {
  const home = formation[slot];
  const dir = team.attacksRight ? 1 : -1;
  const x = team.attacksRight ? home.x * PITCH_W : PITCH_W - home.x * PITCH_W;
  const y = home.y * PITCH_H;
  return {
    team: team.key,
    teamRef: team,
    role: home.role,
    number: [1, 4, 5, 8, 9][slot],
    x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    facing: dir,
    stamina: TUNING.staminaMax,
    sprinting: false,
    diveT: 0, // goalkeeper dive timer
    celebrateT: 0,
    kickCooldown: 0,
  };
}

export function stepPlayer(p, dt) {
  const damp = Math.exp(-TUNING.friction * dt);
  p.vx *= damp;
  p.vy *= damp;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const r = TUNING.playerRadius;
  p.x = Math.max(r, Math.min(PITCH_W - r, p.x));
  p.y = Math.max(r, Math.min(PITCH_H - r, p.y));
  if (Math.abs(p.vx) > 20 || Math.abs(p.vy) > 20) p.facing = p.vx >= 0 ? 1 : -1;
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.diveT > 0) p.diveT -= dt;
  if (p.celebrateT > 0) p.celebrateT -= dt;
}

export function acceleratePlayer(p, ax, ay, dt, maxSpeed) {
  p.vx += ax * dt;
  p.vy += ay * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSpeed) { p.vx = (p.vx / sp) * maxSpeed; p.vy = (p.vy / sp) * maxSpeed; }
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribble: ball rides just ahead of its owner.
    const o = ball.owner;
    const ahead = 16;
    const tx = o.x + o.facing * ahead;
    const ty = o.y + (o.vy * 0.02);
    ball.x += (tx - ball.x) * Math.min(1, dt * 18);
    ball.y += (ty - ball.y) * Math.min(1, dt * 18);
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    return 'owned';
  }
  const damp = Math.exp(-TUNING.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot or chip rises, then falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 1500 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; ball.vx *= 0.82; ball.vy *= 0.82; }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
  return 'free';
}

export function ballInGoalMouth(ball) {
  const cy = PITCH_H / 2;
  return Math.abs(ball.y - cy) < GOAL_HALF - 2;
}

// Returns 'home' | 'away' when a goal is scored, else null. A goal counts
// the moment the ball's centre crosses the line inside the mouth, below
// crossbar height. The ball is NOT bounced off the surround here: leaving
// the field is a restart, decided by the match (see outOfBoundsSide).
export function resolveBallBounds(ball) {
  if (ball.x < 0 && ballInGoalMouth(ball) && ball.z < 26) return 'away';
  if (ball.x > PITCH_W && ballInGoalMouth(ball) && ball.z < 26) return 'home';
  // Safety net: a runaway ball is stopped, never lost.
  if (ball.x < -140 || ball.x > PITCH_W + 140 || ball.y < -140 || ball.y > PITCH_H + 140) {
    ball.vx = 0; ball.vy = 0;
  }
  return null;
}

// Where the ball left the field: 'left' | 'right' | 'top' | 'bottom' | null.
// Only called while the ball is free and outside the goal mouths.
export function outOfBoundsSide(ball) {
  if (ball.x < 0) return 'left';
  if (ball.x > PITCH_W) return 'right';
  if (ball.y < 0) return 'top';
  if (ball.y > PITCH_H) return 'bottom';
  return null;
}

export function trapBall(ball, player) {
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.owner) return false;
  if (ball.z > 24) return false;
  // A goalkeeper cannot simply catch a hard shot: those are parried, not
  // trapped (see trySave). Outfield players trap anything under 620.
  const cap = player.role === 'GK' ? 380 : 620;
  if (d < TUNING.trapRadius && speed < cap) {
    ball.owner = player;
    ball.lastTouch = player.team === 'home' ? 0 : 1;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    return true;
  }
  return false;
}

export function kickBall(ball, from, tx, ty, speed, rise) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = rise || 0;
  ball.lastTouch = from.team === 'home' ? 0 : 1;
  from.kickCooldown = 0.25;
}
