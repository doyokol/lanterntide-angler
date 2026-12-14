// Boot: size the canvas to the window while keeping the 1280x720 view,
// run the fixed-timestep loop, and honour ?seed= / ?shot= for replays
// and screenshots. All rules live in state.js; this file is plumbing.

import { VIEW } from './config.js';
import { createGame, update } from './state.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { drainCues } from './audio.js';
import { applyShot } from './shots.js';
import { seedFromLocation } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  canvas.width = Math.floor(VIEW.width * scale * dpr);
  canvas.height = Math.floor(VIEW.height * scale * dpr);
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

const params = new URLSearchParams(location.search);
const game = createGame(seedFromLocation(1207));
let journalOpen = false;
const shot = params.get('shot');
if (shot) {
  journalOpen = applyShot(game, shot);
}

const input = attachInput(canvas, game, VIEW);
fitCanvas();
window.addEventListener('resize', fitCanvas);

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120; // fine steps keep the tension physics honest

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += dt;
  while (accumulator >= STEP) {
    update(game, STEP);
    accumulator -= STEP;
  }
  drainCues(game);
  draw(ctx, game, { journalOpen: journalOpen || input.journalOpen });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
