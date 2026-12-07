// Floodlit Derby — boot + fixed-step loop. One job: wire input, match, render.
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch } from './match.js';
import { drawGame, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('pitch');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();
const match = createMatch(audio);
const game = match.game;

// Staged screenshot states: ?shot=goal|action|corner|fulltime drives the
// same engine to a composed moment. No shot param = the title screen.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot === 'goal' || shot === 'action' || shot === 'corner' || shot === 'fulltime') {
  match.stageShot(shot);
  audio.startCrowd();
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    const edges = input.consumeEdges();
    match.update(STEP, input, edges);
    acc -= STEP;
  }
  drawGame(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
requestAnimationFrame(frame);
