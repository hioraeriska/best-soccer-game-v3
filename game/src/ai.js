// Floodlit Derby — team AI. One job: decide where every non-human player runs.
import { PITCH_W, PITCH_H, GOAL_HALF, TUNING } from './config.js';
import { acceleratePlayer } from './physics.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function goalTarget(team) {
  return team.attacksRight ? { x: PITCH_W, y: PITCH_H / 2 } : { x: 0, y: PITCH_H / 2 };
}
function ownGoal(team) {
  return team.attacksRight ? { x: 0, y: PITCH_H / 2 } : { x: PITCH_W, y: PITCH_H / 2 };
}

function moveToward(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  acceleratePlayer(p, (dx / d) * TUNING.accel, (dy / d) * TUNING.accel, dt, speed);
}

// The goalkeeper: hold the line, track the ball, dive at shots. A dive is
// a real commitment: a short reaction delay, then a lunge at the ball's
// predicted crossing point — it cannot cover the whole mouth.
export function keeperThink(p, ball, dt) {
  const goal = ownGoal(p.teamRef);
  const lineX = p.teamRef.attacksRight ? 26 : PITCH_W - 26;
  const trackY = clamp(ball.y, PITCH_H / 2 - GOAL_HALF - 14, PITCH_H / 2 + GOAL_HALF + 14);
  const shotIncoming = !ball.owner && Math.hypot(ball.vx, ball.vy) > 420 &&
    Math.abs(ball.x - goal.x) < 460;
  if (shotIncoming) {
    if (p.reactT === undefined) p.reactT = 0;
    p.reactT += dt;
    if (p.reactT > 0.18 && p.diveT <= 0) {
      // Predicted crossing point on the goal line, with keeper error.
      const tHit = Math.abs(ball.vx) > 1 ? Math.abs((goal.x - ball.x) / ball.vx) : 0;
      const crossY = ball.y + ball.vy * tHit + (Math.random() - 0.5) * 44;
      p.diveTargetY = clamp(crossY, PITCH_H / 2 - GOAL_HALF, PITCH_H / 2 + GOAL_HALF);
      p.diveT = 0.5;
    }
  } else {
    p.reactT = 0;
  }
  if (p.diveT > 0) {
    moveToward(p, lineX, p.diveTargetY ?? trackY, dt, TUNING.gkSpeed * 1.05);
  } else {
    // Track slowly: a keeper shuffles, it does not teleport across the line.
    moveToward(p, lineX, trackY, dt, TUNING.gkSpeed * 0.55);
  }
  return p;
}

// A defender: press the carrier when close, else mark the nearest threat
// and hold the defensive shape.
export function defenderThink(p, ball, players, dt) {
  const carrier = ball.owner;
  const myGoal = ownGoal(p.teamRef);
  if (carrier && carrier.team !== p.team) {
    const d = dist(p, carrier);
    const nearest = players.filter((q) => q.team === p.team && q.role !== 'GK')
      .reduce((best, q) => (dist(q, carrier) < dist(best, carrier) ? q : best), p);
    if (nearest === p && d < TUNING.pressRadius * 1.6) {
      // Press, but cut off the lane to goal instead of chasing blindly.
      const gx = myGoal.x; const gy = PITCH_H / 2;
      const tx = carrier.x + (gx - carrier.x) * 0.12;
      const ty = carrier.y + (gy - carrier.y) * 0.12;
      moveToward(p, tx, ty, dt, TUNING.aiSpeed * 1.08);
      return p;
    }
    // Mark the most dangerous opponent: the one nearest our goal.
    const threats = players.filter((q) => q.team !== p.team && q.role !== 'GK')
      .sort((a, b) => dist(a, myGoal) - dist(b, myGoal));
    const mark = threats[0];
    if (mark) moveToward(p, (mark.x + myGoal.x) / 2, (mark.y + PITCH_H / 2) / 2, dt, TUNING.aiSpeed);
    return p;
  }
  // Our ball: push up and offer a passing lane.
  const tx = p.homeX + (p.teamRef.attacksRight ? 70 : -70);
  moveToward(p, tx, p.homeY, dt, TUNING.aiSpeed * 0.9);
  return p;
}

// A midfielder: link play — support the carrier, cover space, press on loss.
export function midfielderThink(p, ball, players, dt) {
  const carrier = ball.owner;
  if (carrier && carrier.team === p.team && carrier !== p) {
    // Make a run into the open lane ahead of the carrier.
    const dir = p.teamRef.attacksRight ? 1 : -1;
    const laneY = clamp(carrier.y + (p.homeY - PITCH_H / 2) * 0.9, 90, PITCH_H - 90);
    moveToward(p, carrier.x + dir * 190, laneY, dt, TUNING.aiSpeed);
    return p;
  }
  if (carrier && carrier.team !== p.team) {
    moveToward(p, (carrier.x + p.homeX) / 2, (carrier.y + p.homeY) / 2, dt, TUNING.aiSpeed);
    return p;
  }
  moveToward(p, p.homeX, p.homeY, dt, TUNING.aiSpeed * 0.9);
  return p;
}

// A forward: stay on the shoulder, run in behind, shoot when in range.
export function forwardThink(p, ball, players, dt) {
  const carrier = ball.owner;
  const goal = goalTarget(p.teamRef);
  if (carrier && carrier.team === p.team && carrier !== p) {
    // Run in behind the last defender, toward the far post.
    const dir = p.teamRef.attacksRight ? 1 : -1;
    const farPostY = PITCH_H / 2 + (p.homeY > PITCH_H / 2 ? GOAL_HALF : -GOAL_HALF);
    moveToward(p, goal.x - dir * 150, farPostY, dt, TUNING.aiSpeed * 1.05);
    return p;
  }
  if (carrier && carrier.team !== p.team) {
    moveToward(p, p.homeX, p.homeY, dt, TUNING.aiSpeed * 0.9);
    return p;
  }
  moveToward(p, p.homeX, p.homeY, dt, TUNING.aiSpeed * 0.9);
  return p;
}

// The AI ball carrier: dribble upfield, pass when pressed or a lane opens,
// shoot when the goal is in range. Returns 'pass' | 'shoot' | null when it
// decides to release the ball; match.js performs the kick.
export function carrierThink(p, ball, players, dt) {
  const goal = goalTarget(p.teamRef);
  const dGoal = dist(p, goal);
  const pressers = players.filter((q) => q.team !== p.team && dist(q, p) < 95);
  const dir = p.teamRef.attacksRight ? 1 : -1;
  // Dribble toward goal, veering away from the nearest presser.
  let tx = goal.x - dir * 120;
  let ty = PITCH_H / 2 + (p.y - PITCH_H / 2) * 0.55;
  if (pressers.length > 0) {
    const q = pressers[0];
    tx = p.x + dir * 60;
    ty = p.y + (p.y > q.y ? 70 : -70);
  }
  moveToward(p, tx, ty, dt, TUNING.aiSpeed * 1.02);
  if (p.kickCooldown > 0) return null;
  // Shoot: in range, roughly facing goal, and not too tight an angle.
  if (dGoal < TUNING.shootRange && Math.abs(p.y - PITCH_H / 2) < 190) {
    if (Math.random() < TUNING.aiShootChance * dt * 3) return 'shoot';
  }
  // Pass: pressed hard, or a teammate is clearly open upfield.
  const mates = players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
  const openMate = mates.find((q) => {
    const ahead = (q.x - p.x) * dir > 60;
    const free = players.filter((r) => r.team !== p.team).every((r) => dist(r, q) > 70);
    return ahead && free;
  });
  if ((pressers.length >= 2 || openMate) && Math.random() < TUNING.aiPassChance * dt * 2.4) {
    return 'pass';
  }
  return null;
}

export function bestPassTarget(p, players) {
  const dir = p.teamRef.attacksRight ? 1 : -1;
  const mates = players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const q of mates) {
    const ahead = (q.x - p.x) * dir;
    const d = dist(p, q);
    if (d < 40 || d > 520) continue;
    const pressure = players.filter((r) => r.team !== p.team && dist(r, q) < 80).length;
    const score = ahead * 0.9 - d * 0.35 - pressure * 90 + (q.role === 'FW' ? 40 : 0);
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best;
}
