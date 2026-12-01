// EMBER TRAIL — main.js
// Titik masuk: loop 60fps fixed-step, layar judul / main / game over, wiring input
// -> world -> render -> audio, plus mode screenshot ?shot=N&seed=S (beku + __shotReady).

import { STEP, VIEW } from './config.js';
import { makeRng } from './random.js';
import { createInput, keyboardSteer, consumePress, endFrame } from './input.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { stageShotWithRng } from './shots.js';
import {
  unlockAudio, toggleMute, sfxBurn, sfxOrb, sfxGraze, sfxWave, sfxClear,
  sfxDeath, sfxGameOver, sfxHerald,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '20261202', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 20261202;

const BEST_KEY = 'ember-trail-best';
function loadBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Hosting memblokir penyimpanan — skor terbaik sesi ini tetap tampil.
  }
}

const input = createInput(canvas);
let screen = SCREEN_TITLE;
let state = null;
let shotMode = false;
// Pegangan baca-saja untuk playtest otomatis (CDP); tidak dipakai game sendiri.
window.__emberState = null;

if (shotName) {
  // Mode screenshot: adegan di-stage secara deterministik, simulasi dibekukan.
  shotMode = true;
  const staged = stageShotWithRng(shotName, seed, createWorld(makeRng(seed)));
  state = staged.state;
  screen = staged.screen;
  state.best = Math.max(state.best, state.score, loadBest());
} else {
  state = createWorld(makeRng((Math.random() * 1e9) | 0));
  state.best = loadBest();
}
window.__emberState = state;

function playEventSounds() {
  for (const e of state.events) {
    if (e === 'burn') sfxBurn(state.combo);
    else if (e === 'orb') sfxOrb(false);
    else if (e === 'gold') sfxOrb(true);
    else if (e === 'graze') sfxGraze();
    else if (e === 'wave') sfxWave();
    else if (e === 'clear') sfxClear();
    else if (e === 'herald') sfxHerald();
    else if (e === 'death') sfxDeath();
    else if (e === 'over') sfxGameOver();
  }
  state.events.length = 0;
}

function startGame() {
  unlockAudio();
  resetWorld(state, state.best);
  screen = SCREEN_PLAY;
}

function toOver() {
  screen = SCREEN_OVER;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
}

// Arah gerak frame ini: keyboard diutamakan; bila tidak ada tombol arah dan mouse
// pernah bergerak, komet mengikuti pointer (berhenti bila sudah dekat).
function currentSteer() {
  const kb = keyboardSteer(input);
  if (kb) return kb;
  if (!input.pointerActive) return null;
  const c = state.comet;
  const dx = input.pointer.x - c.x;
  const dy = input.pointer.y - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 14) return null;
  return { x: dx / d, y: dy / d };
}

let last = performance.now();
let acc = 0;
let frames = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames += 1;

  if (!shotMode) {
    if (consumePress(input, 'KeyM')) toggleMute();
    if (screen === SCREEN_TITLE) {
      // Mulai hanya lewat tombol yang jelas (Enter / spasi / klik / panah) —
      // tombol M (mute) tidak boleh ikut memulai game.
      if (consumePress(input, 'Enter', 'Space', 'PointerDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD')) startGame();
    } else if (screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(state, currentSteer(), STEP);
        acc -= STEP;
        if (state.over) { toOver(); break; }
      }
      playEventSounds();
      if (consumePress(input, 'KeyR')) startGame();
    } else if (screen === SCREEN_OVER) {
      if (consumePress(input, 'KeyR', 'Enter', 'Space', 'PointerDown')) startGame();
    }
    endFrame(input);
  }

  render(ctx, state, screen, now / 1000);

  // Screenshot: beri 2 frame supaya canvas benar-benar terlukis, lalu beri sinyal.
  if (shotMode && frames >= 2) {
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
