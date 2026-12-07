// Floodlit Derby — match state machine. One job: rules, flow, scoring.
import { PITCH_W, PITCH_H, GOAL_HALF, TEAMS, FORMATION, TUNING, MATCH_SECONDS, GOAL_CELEBRATION_MS, RESTART_MS } from './config.js';
import { makeBall, makePlayer, stepPlayer, stepBall, acceleratePlayer, resolveBallBounds, outOfBoundsSide, trapBall, kickBall } from './physics.js';
import { keeperThink, defenderThink, midfielderThink, forwardThink, carrierThink, bestPassTarget } from './ai.js';

const CONFETTI_COLORS = ['#ffd23e', '#ff6a1a', '#17b8a6', '#ffffff', '#ff8fa3', '#9be15d'];

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function createMatch(audio) {
  const game = {
    state: 'title',
    stateT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    players: [],
    ball: makeBall(),
    activePlayer: null,
    particles: [],
    excitement: 0,
    shake: 0,
    goalText: '',
    resultText: '',
    restartLabel: '',
    restartTeam: 0,
    restartPos: { x: PITCH_W / 2, y: PITCH_H / 2 },
    restartKind: 'kickoff',
    kickoffTeam: 0,
    shotCharge: 0,
    muted: false,
    stats: { shots: 0, saves: 0, passes: 0 },
  };

  function buildTeams() {
    game.players = [];
    for (let t = 0; t < 2; t++) {
      for (let s = 0; s < 5; s++) game.players.push(makePlayer(TEAMS[t], s, FORMATION));
    }
  }

  function resetPositions(kickoffTeam) {
    buildTeams();
    game.ball = makeBall();
    const fw = game.players.find((p) => p.teamRef === TEAMS[kickoffTeam] && p.role === 'FW');
    game.ball.x = PITCH_W / 2;
    game.ball.y = PITCH_H / 2;
    game.ball.owner = fw;
    game.ball.lastTouch = kickoffTeam;
    game.activePlayer = game.players.find((p) => p.teamRef === TEAMS[0] && p.role === 'MF');
    game.kickoffTeam = kickoffTeam;
  }

  function spawnConfetti(x, y, n) {
    for (let i = 0; i < n; i++) {
      game.particles.push({
        x: x + (Math.random() - 0.5) * 120,
        y: y + (Math.random() - 0.5) * 60,
        z: 20 + Math.random() * 130,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 60,
        vz: 40 + Math.random() * 120,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        life: 2.2,
        maxLife: 2.2,
      });
    }
  }

  function startMatch() {
    game.score = [0, 0];
    game.clock = MATCH_SECONDS;
    game.particles = [];
    game.excitement = 0;
    resetPositions(0);
    game.state = 'kickoff';
    game.stateT = 0;
    audio.unlock();
    audio.whistle(false);
    audio.startCrowd();
  }

  function toKickoff(team) {
    resetPositions(team);
    game.state = 'kickoff';
    game.stateT = 0;
  }

  function toFullTime() {
    game.state = 'fulltime';
    game.stateT = 0;
    game.ball.owner = null;
    game.ball.vx = 0; game.ball.vy = 0;
    audio.whistle(true);
    audio.stopCrowd();
    const [h, a] = game.score;
    game.resultText = h > a ? 'Ember Rovers win the derby!'
      : a > h ? 'Tidebreak United take it!'
      : 'Dead level — a derby draw!';
  }

  function onGoal(scoringTeam) {
    game.score[scoringTeam]++;
    const scorerName = scoringTeam === 0 ? 'Ember Rovers' : 'Tidebreak United';
    const scorerPlayer = game.players.find((p) => p.teamRef === TEAMS[scoringTeam] && p.role === 'FW');
    if (scorerPlayer) scorerPlayer.celebrateT = 2.6;
    for (const p of game.players) {
      if (p.teamRef === TEAMS[scoringTeam]) p.celebrateT = Math.max(p.celebrateT, 1.8);
    }
    game.goalText = scorerName + ' — No. ' + (scorerPlayer ? scorerPlayer.number : 9);
    game.state = 'goal';
    game.stateT = 0;
    game.excitement = 1;
    game.shake = 9;
    const gx = scoringTeam === 0 ? PITCH_W : 0;
    spawnConfetti(gx, PITCH_H / 2, 130);
    game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0;
    game.ball.x = clamp(game.ball.x, 6, PITCH_W - 6);
    game.ball.y = PITCH_H / 2 + (Math.random() - 0.5) * 40;
    audio.cheer(true);
    audio.whistle(false);
    audio.swellCrowd(true);
  }

  function decideRestart(side) {
    const last = game.ball.lastTouch; // 0 home, 1 away
    let kind;
    let team;
    let pos;
    if (side === 'top' || side === 'bottom') {
      kind = 'throw-in';
      team = 1 - last;
      pos = { x: clamp(game.ball.x, 60, PITCH_W - 60), y: side === 'top' ? 16 : PITCH_H - 16 };
    } else if (side === 'left') {
      // Behind the left goal line. Home defends left; away attacks left.
      if (last === 1) { kind = 'corner'; team = 1; pos = { x: 14, y: game.ball.y < PITCH_H / 2 ? 14 : PITCH_H - 14 }; }
      else { kind = 'goal kick'; team = 0; pos = { x: 110, y: PITCH_H / 2 + 90 }; }
    } else {
      if (last === 0) { kind = 'corner'; team = 0; pos = { x: PITCH_W - 14, y: game.ball.y < PITCH_H / 2 ? 14 : PITCH_H - 14 }; }
      else { kind = 'goal kick'; team = 1; pos = { x: PITCH_W - 110, y: PITCH_H / 2 - 90 }; }
    }
    game.restartKind = kind;
    game.restartTeam = team;
    game.restartPos = pos;
    game.restartLabel = kind.toUpperCase() + ' — ' + TEAMS[team].name.toUpperCase();
    game.state = 'restart';
    game.stateT = 0;
    game.ball.owner = null;
    game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0;
    game.ball.x = pos.x; game.ball.y = pos.y; game.ball.z = 0;
    audio.whistle(false);
  }

  function finishRestart() {
    // Nearest outfield player of the restart team takes the ball.
    const takers = game.players.filter((p) => p.teamRef === TEAMS[game.restartTeam] && p.role !== 'GK')
      .sort((a, b) => dist(a, game.restartPos) - dist(b, game.restartPos));
    const taker = takers[0];
    if (taker) {
      taker.x = game.restartPos.x;
      taker.y = game.restartPos.y;
      taker.vx = 0; taker.vy = 0;
      game.ball.owner = taker;
      game.ball.lastTouch = game.restartTeam;
      if (game.restartTeam === 0) game.activePlayer = taker;
    }
    game.state = 'play';
    game.stateT = 0;
  }

  function separatePlayers() {
    const ps = game.players;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i]; const b = ps[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = TUNING.playerRadius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d; const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  function tryTrap() {
    // Nearest player to the ball gets first chance.
    const ordered = [...game.players].sort((a, b) => dist(a, game.ball) - dist(b, game.ball));
    for (const p of ordered) {
      if (trapBall(game.ball, p)) {
        if (p.team === 'home') game.activePlayer = p;
        return;
      }
    }
  }

  function trySave() {
    if (game.ball.owner) return;
    const speed = Math.hypot(game.ball.vx, game.ball.vy);
    if (speed < 420) return;
    for (const p of game.players) {
      if (p.role !== 'GK') continue;
      const d = dist(p, game.ball);
      if (d < 20 && game.ball.z < 30) {
        // Parry: ball spins away, up and out.
        game.ball.vx = -game.ball.vx * 0.35 + (Math.random() - 0.5) * 160;
        game.ball.vy = -game.ball.vy * 0.35 + (p.y > PITCH_H / 2 ? -160 : 160);
        game.ball.vz = 150;
        game.ball.x = p.x + (p.teamRef.attacksRight ? -20 : 20);
        p.diveT = 0.5;
        game.stats.saves++;
        game.excitement = Math.max(game.excitement, 0.55);
        audio.groan();
        audio.bounce();
        return;
      }
    }
  }

  function humanControl(dt, input, edges) {
    const p = game.activePlayer;
    if (!p) return;
    // Movement with sprint + stamina.
    const wantSprint = input.sprint && p.stamina > TUNING.staminaMinSprint && (input.moveX !== 0 || input.moveY !== 0);
    const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
    p.sprinting = wantSprint;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
    else p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegen * dt);
    if (input.moveX !== 0 || input.moveY !== 0) {
      acceleratePlayer(p, input.moveX * TUNING.accel, input.moveY * TUNING.accel, dt, speed);
    }
    game.shotCharge = input.shootChargeNow();
    // Switch player.
    if (edges.switch) {
      const mates = game.players.filter((q) => q.team === 'home' && q.role !== 'GK' && q !== p)
        .sort((a, b) => dist(a, game.ball) - dist(b, game.ball));
      if (mates[0]) game.activePlayer = mates[0];
    }
    const hasBall = game.ball.owner === p;
    if (!hasBall) return;
    // One kick per 0.25s: no shot/pass spam, every release must count.
    if (p.kickCooldown > 0) return;
    if (edges.pass) {
      const target = bestPassTarget(p, game.players);
      if (target) {
        const tx = target.x + target.vx * TUNING.passLead;
        const ty = target.y + target.vy * TUNING.passLead;
        kickBall(game.ball, p, tx, ty, TUNING.passSpeed, 0);
        game.stats.passes++;
        audio.pass();
      } else {
        kickBall(game.ball, p, p.x + p.facing * 200, p.y, TUNING.passSpeed * 0.7, 0);
        audio.pass();
      }
    }
    if (edges.shootRelease) {
      shootFrom(p, edges.shootCharge);
    }
    if (edges.clickShot) {
      shootAtPoint(p, edges.clickX, edges.clickY);
    }
  }

  function shootFrom(p, charge) {
    const goal = p.teamRef.attacksRight ? { x: PITCH_W, y: PITCH_H / 2 } : { x: 0, y: PITCH_H / 2 };
    // Aim at a post, not at the keeper: a shot straight down the middle is
    // a save; a shot near the woodwork is a goal.
    const postSide = Math.random() < 0.5 ? -1 : 1;
    const ty = goal.y + postSide * (GOAL_HALF - 12 - Math.random() * 14);
    const speed = TUNING.shootSpeed * (0.72 + 0.45 * charge);
    kickBall(game.ball, p, goal.x, ty, speed, 130 + charge * 260);
    game.stats.shots++;
    game.excitement = Math.max(game.excitement, 0.5);
    audio.kick(0.5 + charge * 0.5);
  }

  function shootAtPoint(p, screenX, screenY) {
    // Convert screen coords (1280x800 view) back to pitch coords.
    const pitchX = screenX - 115;
    const pitchY = screenY - 80;
    if (pitchX < -40 || pitchX > PITCH_W + 40 || pitchY < -40 || pitchY > PITCH_H + 40) return;
    const d = dist(p, { x: pitchX, y: pitchY });
    const speed = Math.min(TUNING.shootSpeed * 1.05, 380 + d * 0.9);
    kickBall(game.ball, p, pitchX, pitchY, speed, d > 260 ? 170 : 60);
    game.stats.shots++;
    game.excitement = Math.max(game.excitement, 0.45);
    audio.kick(0.7);
  }

  function aiControl(dt) {
    for (const p of game.players) {
      if (p === game.activePlayer) continue;
      if (p.role === 'GK') { keeperThink(p, game.ball, dt); continue; }
      if (game.ball.owner === p) {
        const decision = carrierThink(p, game.ball, game.players, dt);
        if (decision === 'pass') {
          const target = bestPassTarget(p, game.players);
          if (target) {
            kickBall(game.ball, p, target.x + target.vx * TUNING.passLead, target.y + target.vy * TUNING.passLead, TUNING.passSpeed, 0);
            audio.pass();
          }
        } else if (decision === 'shoot') {
          shootFrom(p, 0.45 + Math.random() * 0.4);
        }
        continue;
      }
      if (p.role === 'DF') defenderThink(p, game.ball, game.players, dt);
      else if (p.role === 'MF') midfielderThink(p, game.ball, game.players, dt);
      else forwardThink(p, game.ball, game.players, dt);
    }
    // Stamina regen for AI players.
    for (const p of game.players) {
      if (p !== game.activePlayer) p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegen * dt);
    }
  }

  function stepPlay(dt, input, edges) {
    game.clock -= dt;
    if (game.clock <= 0) { game.clock = 0; toFullTime(); return; }
    humanControl(dt, input, edges);
    aiControl(dt);
    for (const p of game.players) stepPlayer(p, dt);
    separatePlayers();
    // Tackles: a defender tight on the carrier can poke the ball free.
    // Without this, pressing is decoration and the carrier walks to goal.
    const carrier = game.ball.owner;
    if (carrier) {
      for (const q of game.players) {
        if (q.team === carrier.team) continue;
        if (q.kickCooldown > 0) continue;
        if (dist(q, carrier) < 24 && Math.random() < dt * 1.1) {
          game.ball.owner = null;
          const dir = q.teamRef.attacksRight ? 1 : -1;
          game.ball.vx = dir * 170 + (Math.random() - 0.5) * 140;
          game.ball.vy = (Math.random() - 0.5) * 180;
          game.ball.lastTouch = q.team === 'home' ? 0 : 1;
          q.kickCooldown = 0.8;
          audio.bounce();
          break;
        }
      }
    }
    stepBall(game.ball, dt);
    if (!game.ball.owner) {
      tryTrap();
      trySave();
      const goal = resolveBallBounds(game.ball);
      if (goal) { onGoal(goal === 'home' ? 0 : 1); return; }
      const side = outOfBoundsSide(game.ball);
      if (side) { decideRestart(side); return; }
    }
    // Auto-switch: the human always controls the home player nearest the
    // action when the ball is loose or with the other team.
    if (!game.ball.owner || game.ball.owner.team !== 'home') {
      const mates = game.players.filter((q) => q.team === 'home' && q.role !== 'GK');
      const nearest = mates.reduce((best, q) => (dist(q, game.ball) < dist(best, game.ball) ? q : best), mates[0]);
      if (nearest && nearest !== game.activePlayer && game.ball.owner?.team !== 'home') {
        // Only switch when the ball is actually closer to someone else.
        if (dist(nearest, game.ball) < dist(game.activePlayer, game.ball) - 30) game.activePlayer = nearest;
      }
    }
    if (game.ball.owner && game.ball.owner.team === 'home') game.activePlayer = game.ball.owner;
  }

  function update(dt, input, edges) {
    game.stateT += dt;
    game.excitement = Math.max(0, game.excitement - dt * 0.22);
    game.shake = Math.max(0, game.shake - dt * 26);
    // Confetti falls.
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.life -= dt;
      pt.z += pt.vz * dt;
      pt.vz -= 320 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.z < 0) { pt.z = 0; pt.vz = 0; pt.vx *= 0.9; pt.vy *= 0.9; }
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    if (edges.mute) game.muted = audio.toggleMute();
    if (game.state === 'title') {
      if (edges.start) startMatch();
      return;
    }
    if (game.state === 'paused') {
      if (edges.pause || edges.start) { game.state = 'play'; game.stateT = 0; }
      return;
    }
    if (edges.pause && game.state === 'play') { game.state = 'paused'; game.stateT = 0; return; }
    if (game.state === 'kickoff') {
      if (game.stateT > 0.9) { game.state = 'play'; game.stateT = 0; }
      for (const p of game.players) stepPlayer(p, dt);
      stepBall(game.ball, dt);
      return;
    }
    if (game.state === 'goal') {
      for (const p of game.players) stepPlayer(p, dt);
      if (game.stateT * 1000 > GOAL_CELEBRATION_MS) toKickoff(1 - game.ball.lastTouch);
      return;
    }
    if (game.state === 'restart') {
      if (game.stateT * 1000 > RESTART_MS) finishRestart();
      return;
    }
    if (game.state === 'fulltime') {
      if (edges.restart || edges.start) startMatch();
      return;
    }
    if (game.state === 'play') stepPlay(dt, input, edges);
  }

  // Staged states for the entry's screenshots: the same engine, set up at a
  // composed moment. Only used through the ?shot= URL parameter.
  function stageShot(kind) {
    buildTeams();
    game.particles = [];
    if (kind === 'goal') {
      game.score = [1, 0];
      game.clock = 72;
      const scorer = game.players.find((p) => p.team === 'home' && p.role === 'FW');
      scorer.x = PITCH_W - 120; scorer.y = PITCH_H / 2 - 30; scorer.celebrateT = 2.6;
      for (const p of game.players) if (p.team === 'home') p.celebrateT = Math.max(p.celebrateT, 1.8);
      game.ball.owner = null;
      game.ball.x = PITCH_W - 14; game.ball.y = PITCH_H / 2 + 8; game.ball.z = 0;
      game.ball.vx = 0; game.ball.vy = 0;
      game.goalText = 'Ember Rovers — No. 9';
      game.excitement = 1;
      game.shake = 0;
      spawnConfetti(PITCH_W - 60, PITCH_H / 2, 130);
      game.state = 'goal';
      game.stateT = 0.7;
      game.activePlayer = scorer;
    } else if (kind === 'action') {
      game.score = [1, 0];
      game.clock = 107;
      const passer = game.players.find((p) => p.team === 'home' && p.role === 'MF');
      passer.x = 560; passer.y = 330;
      const runner = game.players.find((p) => p.team === 'home' && p.role === 'FW');
      runner.x = 780; runner.y = 300;
      const df = game.players.find((p) => p.team === 'away' && p.role === 'DF');
      df.x = 640; df.y = 380;
      game.ball.owner = null;
      game.ball.x = 600; game.ball.y = 335; game.ball.z = 0;
      game.ball.vx = 520; game.ball.vy = 60;
      game.ball.lastTouch = 0;
      game.excitement = 0.35;
      game.state = 'play';
      game.stateT = 0;
      game.activePlayer = passer;
    } else if (kind === 'corner') {
      game.score = [0, 0];
      game.clock = 150;
      game.ball.owner = null;
      game.ball.x = PITCH_W - 14; game.ball.y = 14; game.ball.z = 0;
      game.ball.vx = 0; game.ball.vy = 0;
      const taker = game.players.find((p) => p.team === 'home' && p.role === 'MF');
      taker.x = PITCH_W - 44; taker.y = 44;
      const boxSpots = [[880, 260], [900, 330], [860, 400], [930, 290], [940, 380], [830, 330]];
      let i = 0;
      for (const p of game.players) {
        if (p === taker) continue;
        const s = boxSpots[i++ % boxSpots.length];
        p.x = s[0] + (Math.random() - 0.5) * 30;
        p.y = s[1] + (Math.random() - 0.5) * 30;
      }
      game.restartKind = 'corner';
      game.restartTeam = 0;
      game.restartLabel = 'CORNER — EMBER ROVERS';
      game.state = 'restart';
      game.stateT = 0.4;
      game.activePlayer = taker;
    } else if (kind === 'fulltime') {
      game.score = [2, 1];
      game.clock = 0;
      game.resultText = 'Ember Rovers win the derby!';
      game.ball.owner = null;
      game.ball.x = PITCH_W / 2; game.ball.y = PITCH_H / 2;
      game.state = 'fulltime';
      game.stateT = 0;
    }
  }

  buildTeams();
  resetPositions(0);
  return { game, update, startMatch, stageShot };
}
