// Floodlit Derby — canvas renderer. One job: draw the night match.
import { PITCH_W, PITCH_H, GOAL_HALF, GOAL_DEPTH, TEAMS, TUNING } from './config.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const OX = 115; // pitch origin on screen
const OY = 80;

// Crowd dots, seeded once so the stands stay stable frame to frame.
const CROWD = [];
(function seedCrowd() {
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const palette = ['#ffd23e', '#ff6a1a', '#17b8a6', '#eaf6ff', '#ff8fa3', '#9be15d', '#c9a7ff', '#f2f2f2'];
  const bands = [
    { x0: 8, x1: 100, y0: 8, y1: 792 },
    { x0: 1180, x1: 1272, y0: 8, y1: 792 },
    { x0: 8, x1: 1272, y0: 8, y1: 66 },
    { x0: 8, x1: 1272, y0: 768, y1: 792 },
  ];
  for (const b of bands) {
    const n = Math.floor(((b.x1 - b.x0) * (b.y1 - b.y0)) / 260);
    for (let i = 0; i < n; i++) {
      CROWD.push({
        x: b.x0 + rnd() * (b.x1 - b.x0),
        y: b.y0 + rnd() * (b.y1 - b.y0),
        c: palette[Math.floor(rnd() * palette.length)],
        ph: rnd() * Math.PI * 2,
        r: 2.4 + rnd() * 2.2,
      });
    }
  }
})();

function px(x) { return OX + x; }
function py(y) { return OY + y; }
function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, excitement, t) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow cones from the four corners.
  const towers = [[40, 30], [1240, 30], [40, 770], [1240, 770]];
  for (const [tx, ty] of towers) {
    const g = ctx.createRadialGradient(tx, ty, 8, tx, ty, 420);
    g.addColorStop(0, 'rgba(255,244,200,0.55)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 420, ty - 420, 840, 840);
    ctx.fillStyle = '#dfe6ff';
    ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b93ad';
    ctx.fillRect(tx - 2, ty, 4, ty < 400 ? 46 : -46);
  }
  // Crowd dots, jumping when the crowd is excited.
  for (const d of CROWD) {
    const jump = excitement > 0.05 ? Math.abs(Math.sin(t * 9 + d.ph)) * 9 * excitement : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2); ctx.fill();
  }
  // Advertising boards around the pitch.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ads = ['MAKE.FUN', 'FLOODLIT DERBY', 'EMBER ROVERS', 'TIDEBREAK UTD', 'NIGHT FOOTBALL'];
  for (let i = 0; i < ads.length; i++) {
    const x = 190 + i * 230;
    ctx.fillStyle = i % 2 ? '#12233d' : '#1d2b4a';
    ctx.fillRect(x - 95, 764, 190, 24);
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(ads[i], x, 777);
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#1d7a37' : '#229040';
    ctx.fillRect(px(i * (PITCH_W / 10)), py(0), PITCH_W / 10 + 1, PITCH_H);
  }
  // Vignette: darker at the edges, lit in the middle.
  const g = ctx.createRadialGradient(px(PITCH_W / 2), py(PITCH_H / 2), 180, px(PITCH_W / 2), py(PITCH_H / 2), 760);
  g.addColorStop(0, 'rgba(255,255,220,0.07)');
  g.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(px(0), py(0), PITCH_W, PITCH_H);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px(0), py(0), PITCH_W, PITCH_H);
  // Halfway line + centre circle + spot.
  ctx.beginPath(); ctx.moveTo(px(PITCH_W / 2), py(0)); ctx.lineTo(px(PITCH_W / 2), py(PITCH_H)); ctx.stroke();
  ctx.beginPath(); ctx.arc(px(PITCH_W / 2), py(PITCH_H / 2), 86, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(px(PITCH_W / 2), py(PITCH_H / 2), 4, 0, Math.PI * 2); ctx.fill();
  // Boxes, six-yard boxes, penalty spots, arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : PITCH_W;
    const s = side === 0 ? 1 : -1;
    ctx.strokeRect(px(Math.min(x0, x0 + s * 150)), py(PITCH_H / 2 - 190), 150, 380);
    ctx.strokeRect(px(Math.min(x0, x0 + s * 55)), py(PITCH_H / 2 - 110), 55, 220);
    ctx.beginPath(); ctx.arc(px(x0 + s * 105), py(PITCH_H / 2), 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(px(x0 + s * 105), py(PITCH_H / 2), 78, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    const corners = [
      [0, 0, 0, Math.PI / 2],
      [PITCH_W, 0, Math.PI / 2, Math.PI],
      [0, PITCH_H, -Math.PI / 2, 0],
      [PITCH_W, PITCH_H, Math.PI, Math.PI * 1.5],
    ];
    for (const [cx, cy, a0, a1] of corners) {
      ctx.beginPath();
      ctx.arc(px(cx), py(cy), 14, a0, a1);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH_H / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : PITCH_W;
    const s = side === 0 ? -1 : 1;
    // Net: translucent white grid behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(px(x0) + (s < 0 ? -GOAL_DEPTH : 0), py(cy - GOAL_HALF), GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px(x0) + s * (i * GOAL_DEPTH) / 4, py(cy - GOAL_HALF)); ctx.lineTo(px(x0) + s * (i * GOAL_DEPTH) / 4, py(cy + GOAL_HALF)); ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px(x0), py(cy - GOAL_HALF + (i * GOAL_HALF * 2) / 4)); ctx.lineTo(px(x0) + s * GOAL_DEPTH, py(cy - GOAL_HALF + (i * GOAL_HALF * 2) / 4)); ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px(x0), py(cy - GOAL_HALF)); ctx.lineTo(px(x0) + s * GOAL_DEPTH, py(cy - GOAL_HALF));
    ctx.lineTo(px(x0) + s * GOAL_DEPTH, py(cy + GOAL_HALF)); ctx.lineTo(px(x0), py(cy + GOAL_HALF));
    ctx.stroke();
  }
}

function drawPlayers(ctx, game) {
  const ordered = [...game.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) {
    const sx = px(p.x);
    const sy = py(p.y);
    const jump = p.celebrateT > 0 ? Math.abs(Math.sin(p.celebrateT * 10)) * 8 : 0;
    const dive = p.diveT > 0 ? 6 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Scorer's gold ring during a celebration.
    if (p.celebrateT > 0) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy - jump, 19, 0, Math.PI * 2); ctx.stroke();
    }
    // Active player ring.
    if (game.activePlayer === p) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sx, sy - jump, 18, 0, Math.PI * 2); ctx.stroke();
    }
    // Body.
    ctx.fillStyle = p.teamRef.kit;
    ctx.beginPath(); ctx.arc(sx, sy - jump, TUNING.playerRadius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.teamRef.kitDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = p.teamRef.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - jump);
    ctx.lineTo(sx + p.facing * 11, sy - jump);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), sx, sy - jump + 0.5);
    // Dive stretch for the keeper.
    if (dive) {
      ctx.fillStyle = p.teamRef.kit;
      ctx.beginPath(); ctx.ellipse(sx, sy - jump, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Stamina bar over the active player.
    if (game.activePlayer === p && game.state === 'play') {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(sx - w / 2, sy - jump - 30, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC66' : '#ffb020';
      ctx.fillRect(sx - w / 2, sy - jump - 30, (w * p.stamina) / 100, 5);
    }
  }
}

function drawBall(ctx, game) {
  const b = game.ball;
  const sx = px(b.x);
  const sy = py(b.y);
  const lift = b.z * 0.85;
  // Motion trail.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - (b.vx / speed) * 26, sy - (b.vy / speed) * 26);
    ctx.lineTo(sx, sy);
    ctx.stroke();
  }
  // Shadow shrinks as the ball rises.
  const sh = Math.max(0.35, 1 - b.z / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 8, 10 * sh + 3, 4 * sh + 1.5, 0, 0, Math.PI * 2); ctx.fill();
  // Ball.
  const r = TUNING.ballRadius + Math.min(5, b.z / 14);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, sy - lift, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath(); ctx.arc(sx - 2, sy - lift - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 3, sy - lift + 2, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(px(pt.x) - 3, py(pt.y) - pt.z * 0.85 - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  // Scoreboard.
  const bw = 420;
  const bx = (VIEW_W - bw) / 2;
  ctx.fillStyle = 'rgba(8,12,26,0.92)';
  roundRect(ctx, bx, 8, bw, 56, 10);
  ctx.fill();
  ctx.strokeStyle = '#2c3f6e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText(TEAMS[0].short, bx + 52, 30);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.score[0] + '  -  ' + game.score[1], bx + bw / 2, 30);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText(TEAMS[1].short, bx + bw - 52, 30);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  const clockText = game.state === 'fulltime' ? 'FULL TIME' : fmtClock(game.clock);
  ctx.fillText(clockText, bx + bw / 2, 53);
  // Team names at the sides of the board.
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, 14, 26);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, VIEW_W - 14, 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('FLOODLIT DERBY', 14, 46);
  ctx.textAlign = 'right';
  ctx.fillText(game.muted ? 'M: sound off' : 'M: sound on', VIEW_W - 14, 46);
  // Controls hint.
  ctx.textAlign = 'center';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(207,227,255,0.75)';
  ctx.fillText('WASD / arrows move   •   X pass   •   hold C shoot   •   Shift sprint   •   Q switch   •   click to shoot   •   P pause', VIEW_W / 2, 796);
}

function drawCenterText(ctx, lines, y0) {
  let y = y0;
  ctx.textAlign = 'center';
  for (const line of lines) {
    ctx.font = line.font;
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, VIEW_W / 2, y);
    y += line.gap;
  }
}

export function drawGame(ctx, game, t) {
  // Screen shake on goals: the world jolts, the HUD stays put.
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawStands(ctx, game.excitement, t);
  drawPitch(ctx);
  drawGoals(ctx);
  drawParticles(ctx, game);
  drawPlayers(ctx, game);
  drawBall(ctx, game);
  // Shot-charge bar above the ball carrier.
  if (game.shotCharge > 0.05 && game.ball.owner) {
    const sx = px(game.ball.owner.x);
    const sy = py(game.ball.owner.y);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 22, sy - 46, 44, 6);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(sx - 22, sy - 46, 44 * game.shotCharge, 6);
  }
  ctx.restore();
  drawHud(ctx, game);

  if (game.state === 'title') {
    ctx.fillStyle = 'rgba(5,8,18,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCenterText(ctx, [
      { font: 'bold 64px system-ui, sans-serif', color: '#ffd23e', text: 'FLOODLIT DERBY', gap: 76 },
      { font: 'bold 26px system-ui, sans-serif', color: '#ffffff', text: 'Ember Rovers  vs  Tidebreak United', gap: 44 },
      { font: '20px system-ui, sans-serif', color: '#cfe3ff', text: 'Five-a-side under the lights  •  3:00 on the clock  •  most goals wins', gap: 40 },
      { font: 'bold 22px system-ui, sans-serif', color: '#7CFC66', text: 'Press ENTER or click to kick off', gap: 34 },
      { font: '16px system-ui, sans-serif', color: '#9fb4d8', text: 'WASD move  •  X pass  •  hold C to shoot  •  Shift sprint  •  Q switch player', gap: 0 },
    ], 300);
  }

  if (game.state === 'goal') {
    const pop = Math.min(1, game.stateT * 4);
    ctx.save();
    ctx.translate(VIEW_W / 2, 330);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(8,12,26,0.88)';
    roundRect(ctx, -260, -58, 520, 116, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 62px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, -12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(game.goalText, 0, 34);
    ctx.restore();
  }

  if (game.state === 'restart') {
    ctx.fillStyle = 'rgba(8,12,26,0.85)';
    roundRect(ctx, VIEW_W / 2 - 190, 300, 380, 64, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(game.restartLabel, VIEW_W / 2, 332);
  }

  if (game.state === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('KICK OFF', VIEW_W / 2, 330);
  }

  if (game.state === 'paused') {
    ctx.fillStyle = 'rgba(5,8,18,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCenterText(ctx, [
      { font: 'bold 44px system-ui, sans-serif', color: '#ffffff', text: 'PAUSED', gap: 46 },
      { font: '20px system-ui, sans-serif', color: '#cfe3ff', text: 'Press P to resume', gap: 0 },
    ], 360);
  }

  if (game.state === 'fulltime') {
    ctx.fillStyle = 'rgba(5,8,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 560;
    const x = (VIEW_W - w) / 2;
    ctx.fillStyle = 'rgba(10,16,34,0.96)';
    roundRect(ctx, x, 210, w, 300, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 258);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(TEAMS[0].short + '  ' + game.score[0] + ' - ' + game.score[1] + '  ' + TEAMS[1].short, VIEW_W / 2, 330);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(game.resultText, VIEW_W / 2, 392);
    ctx.fillStyle = '#7CFC66';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, 448);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Ember Rovers ' + game.score[0] + ' — ' + game.score[1] + ' Tidebreak United', VIEW_W / 2, 482);
  }
}
