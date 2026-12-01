// EMBER TRAIL — shots.js
// Adegan screenshot deterministik di balik ?shot=1..4&seed=N. Setiap adegan memainkan
// aturan asli maju beberapa detik dengan autopilot (bukan menata sprite palsu),
// lalu membekukan simulasi — frame yang sama muncul di setiap pengambilan.
//   shot 1 — cover: wave 3, mid-play terpadat (jejak panjang, gerombolan, orb, combo)
//   shot 2 — title: layar judul + HUD lengkap
//   shot 3 — wave 6: eskalasi (wisp cepat + pembelah + Herald)
//   shot 4 — game over: mati sungguhan setelah sempat mencetak skor, SKOR AKHIR besar

import { STEP } from './config.js';
import { makeRng } from './random.js';
import { createWorld, resetWorld, stepWorld, summonHerald } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Autopilot: kejar orb terdekat; bila wisp terlalu dekat, menghindar tegak lurus;
// bila tidak ada orb, putar melingkar supaya jejak membentuk simpul pembakar.
function autopilot(state) {
  const c = state.comet;
  let target = null;
  let bestD = Infinity;
  for (const o of state.orbs) {
    const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
    if (d < bestD) { bestD = d; target = o; }
  }
  let tx;
  let ty;
  if (target) {
    tx = target.x - c.x;
    ty = target.y - c.y;
  } else {
    const t = state.time * 0.9;
    tx = Math.cos(t) * 300 + (640 - c.x) * 0.4;
    ty = Math.sin(t) * 200 + (400 - c.y) * 0.4;
  }
  // Hindari wisp terdekat bila sudah dalam jarak bahaya.
  let near = null;
  let nearD = Infinity;
  for (const w of state.wisps) {
    const d = Math.hypot(w.x - c.x, w.y - c.y);
    if (d < nearD) { nearD = d; near = w; }
  }
  if (near && nearD < 110) {
    const ax = c.x - near.x;
    const ay = c.y - near.y;
    const al = Math.hypot(ax, ay) || 1;
    tx = (ax / al) * 2 + (-ay / al) * 0.9;
    ty = (ay / al) * 2 + (ax / al) * 0.9;
  }
  const len = Math.hypot(tx, ty) || 1;
  return { x: tx / len, y: ty / len };
}

// Autopilot ceroboh untuk adegan game over: diam di tempat, wisp akan menangkapnya.
function idlePilot() {
  return { x: 0, y: 0 };
}

function run(state, seconds, pilot, untilOver = false) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, pilot(state), STEP);
    if (untilOver && state.over) break;
  }
}

// Memainkan dunia dari reset sampai adegan siap; mengembalikan layar yang digambar.
// `seed` mengunci RNG supaya spawn, orb, dan gerak autopilot identik tiap run.
export function stageShot(name, seed) {
  const state = createWorld(makeRng(seed));
  return stageShotWithRng(name, seed, state);
}

// Nama adegan boleh angka (URL: ?shot=1..4) atau nama: 1=play, 2=title, 3=wave, 4=over.
const SHOT_NAMES = { 1: 'play', 2: 'title', 3: 'wave', 4: 'over' };

export function stageShotWithRng(name, seed, state) {
  void seed;
  const scene = SHOT_NAMES[name] || name || 'play';
  resetWorld(state, 0);
  if (scene === 'title') {
    run(state, 2.5, autopilot);
    // Layar judul: dunia hidup di baliknya, tapi skor mulai dari 0.
    state.score = 0;
    state.floats.length = 0;
    return { state, screen: SCREEN_TITLE };
  }
  if (scene === 'wave') {
    // Wave 5 (wave Herald): lewati wave 1-4 dengan autopilot, lalu mainkan wave 5
    // sampai gerombolan + Herald terlihat. Bila Herald sudah terbakar duluan,
    // panggil satu lagi yang asli untuk frame ini.
    fastForwardWaves(state, 4);
    run(state, 6, autopilot);
    summonHerald(state);
    densify(state, 10, 3);
    return { state, screen: SCREEN_PLAY };
  }
  if (scene === 'over') {
    // Cari skor dulu (12 detik main bagus), lalu diam sampai game over.
    run(state, 12, autopilot);
    run(state, 60, idlePilot, true);
    return { state, screen: SCREEN_OVER };
  }
  // Default: 'play' (cover) — wave 3 yang padat.
  fastForwardWaves(state, 2);
  run(state, 7, autopilot);
  densify(state, 10, 3);
  return { state, screen: SCREEN_PLAY };
}

// Pastikan adegan cukup padat untuk cover: tambah wisp/orb asli (tetap entitas
// aturan main, bukan hiasan) bila autopilot sudah membakar terlalu banyak.
function densify(state, minWisps, minOrbs) {
  const kinds = ['normal', 'normal', 'swift', 'splitter', 'normal', 'swift'];
  let guard = 0;
  while (state.wisps.length < minWisps && guard < 12) {
    guard += 1;
    const kind = kinds[(state.wisps.length + guard) % kinds.length];
    // Spawn langsung lewat aturan spawn dunia: pakai stepWorld satu langkah
    // dengan spawn paksa di tepi — di sini cukup dorong antrean spawn.
    state.spawnLeft += 1;
    state.spawnTimer = 0;
    stepWorld(state, autopilot(state), STEP);
  }
  guard = 0;
  while (state.orbs.length < minOrbs && guard < 6) {
    guard += 1;
    state.orbTimer = 0;
    stepWorld(state, autopilot(state), STEP);
  }
}

// Maju cepat melewati `waves` wave: jalankan autopilot sampai wave target tercapai
// (fase aktif wave target, bukan fase clear-nya). Berhenti bila game over.
function fastForwardWaves(state, waves) {
  const targetWave = state.wave + waves;
  const maxSteps = Math.floor(300 / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    stepWorld(state, autopilot(state), STEP);
    if (state.over) break;
    if (state.wave >= targetWave && state.wavePhase === 'active') break;
  }
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };
