// EMBER TRAIL — world.js
// Semua aturan main tinggal di sini: komet + jejak, wisp yang mengejar, orb, graze,
// combo, chain, wave, Herald, menang/kalah. Render hanya menggambar state ini;
// input hanya memberi arah gerak. Satu langkah = step(state, steer, dt).

import { CHAIN, COMET, GRAZE, ORB, STEP, TEXT, VIEW, WAVE_CLEAR_BONUS_PER_WAVE, WISP, wavePlan } from './config.js';

export const EVENT_BURN = 'burn';
export const EVENT_ORB = 'orb';
export const EVENT_GOLD = 'gold';
export const EVENT_GRAZE = 'graze';
export const EVENT_DEATH = 'death';
export const EVENT_OVER = 'over';
export const EVENT_WAVE = 'wave';
export const EVENT_HERALD = 'herald';
export const EVENT_CLEAR = 'clear';

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    score: 0,
    best: 0,
    lives: COMET.startLives,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    comet: { x: VIEW.width / 2, y: 430, vx: 0, vy: 0 },
    trail: [],
    wisps: [],
    orbs: [],
    particles: [],
    floats: [],
    spawnLeft: 0,
    spawnTimer: 0,
    orbTimer: 1.2,
    wavePhase: 'intro',
    waveTimer: 1.4,
    plan: wavePlan(1),
    heraldSpawned: false,
    chain: 0,
    chainTimer: 0,
    invuln: 0,
    flash: 0,
    shake: 0,
    over: false,
    deathReason: '',
    events: [],
    stats: { burned: 0, orbs: 0, grazes: 0, wavesCleared: 0 },
  };
  resetWorld(state);
  return state;
}

export function resetWorld(state, best = 0) {
  state.time = 0;
  state.score = 0;
  state.best = best;
  state.lives = COMET.startLives;
  state.wave = 1;
  state.combo = 0;
  state.comboTimer = 0;
  state.mult = 1;
  state.comet.x = VIEW.width / 2;
  state.comet.y = 430;
  state.comet.vx = 0;
  state.comet.vy = 0;
  state.trail.length = 0;
  state.wisps.length = 0;
  state.orbs.length = 0;
  state.particles.length = 0;
  state.floats.length = 0;
  state.chain = 0;
  state.chainTimer = 0;
  state.invuln = 0;
  state.flash = 0;
  state.shake = 0;
  state.over = false;
  state.deathReason = '';
  state.events.length = 0;
  state.stats = { burned: 0, orbs: 0, grazes: 0, wavesCleared: 0 };
  startWave(state, 1);
}

function startWave(state, wave) {
  state.wave = wave;
  state.plan = wavePlan(wave);
  state.spawnLeft = state.plan.total;
  state.spawnTimer = 0.6;
  state.heraldSpawned = false;
  state.wavePhase = 'intro';
  state.waveTimer = 1.4;
  state.events.push(EVENT_WAVE);
  if (state.plan.herald) {
    spawnHerald(state);
    state.events.push(EVENT_HERALD);
  }
}

function edgePoint(state, minFromComet) {
  const rng = state.rng;
  for (let tries = 0; tries < 12; tries += 1) {
    const side = Math.floor(rng.next() * 4);
    let x;
    let y;
    if (side === 0) { x = rng.range(40, VIEW.width - 40); y = 40; }
    else if (side === 1) { x = rng.range(40, VIEW.width - 40); y = VIEW.height - 40; }
    else if (side === 2) { x = 40; y = rng.range(40, VIEW.height - 40); }
    else { x = VIEW.width - 40; y = rng.range(40, VIEW.height - 40); }
    if (dist2(x, y, state.comet.x, state.comet.y) > minFromComet * minFromComet) return { x, y };
  }
  return { x: 60, y: 60 };
}

function pickKind(state) {
  const r = state.rng.next();
  if (r < state.plan.splitterChance) return 'splitter';
  if (r < state.plan.splitterChance + state.plan.swiftChance) return 'swift';
  return 'normal';
}

function spawnWisp(state, kind, x, y) {
  const base = WISP[kind];
  const p = x === undefined ? edgePoint(state, 240) : { x, y };
  state.wisps.push({
    kind,
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    speed: base.speed + state.plan.speedBonus,
    hp: kind === 'herald' ? WISP.herald.hp : 1,
    grazeCd: 0,
    wobble: state.rng.range(0, Math.PI * 2),
    flash: 0,
  });
}

function spawnHerald(state) {
  const p = edgePoint(state, 300);
  state.wisps.push({
    kind: 'herald',
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    radius: WISP.herald.radius,
    speed: WISP.herald.speed,
    hp: WISP.herald.hp,
    grazeCd: 0,
    wobble: 0,
    flash: 0,
  });
  state.heraldSpawned = true;
}

// Dipakai staging screenshot: memunculkan satu Herald asli (HP & perilaku penuh)
// bila autopilot sudah membakar Herald wave itu sebelum frame diambil.
export function summonHerald(state) {
  if (!state.wisps.some((w) => w.kind === 'herald')) spawnHerald(state);
}

function spawnOrb(state, gold) {
  const rng = state.rng;
  const isGold = gold === true ? true : rng.next() < ORB.goldChance;
  state.orbs.push({
    x: rng.range(70, VIEW.width - 70),
    y: rng.range(110, VIEW.height - 70),
    gold: isGold,
    radius: isGold ? ORB.goldRadius : ORB.radius,
    life: ORB.lifeSeconds,
    born: state.time,
  });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const s = state.rng.range(speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: state.rng.range(0.35, 0.8),
      maxLife: 0.8,
      size: state.rng.range(2, 5),
      color,
    });
  }
}

function addFloat(state, x, y, text, color, size) {
  state.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1, size: size || 22 });
}

// Lebar jejak pada satu titik, menurut umurnya: kepala tebal, ujung tipis.
export function trailWidthAt(age) {
  const t = Math.min(1, age / COMET.trailLife);
  return COMET.trailHeadWidth * (1 - t) + COMET.trailTailWidth * t;
}

function burnWisp(state, index) {
  const w = state.wisps[index];
  const isHerald = w.kind === 'herald';
  if (isHerald) {
    w.hp -= 1;
    w.flash = 0.18;
    const dx = w.x - state.comet.x;
    const dy = w.y - state.comet.y;
    const len = Math.hypot(dx, dy) || 1;
    w.x += (dx / len) * 26;
    w.y += (dy / len) * 26;
    burst(state, w.x, w.y, '#ffb020', 8, 200);
    state.events.push(EVENT_BURN);
    if (w.hp > 0) return;
  }
  const base = WISP[w.kind] || WISP.normal;
  state.wisps.splice(index, 1);
  state.stats.burned += 1;
  if (state.chainTimer > 0) state.chain += 1;
  else state.chain = 1;
  state.chainTimer = CHAIN.window;
  const gained = base.score * state.mult + (state.chain - 1) * CHAIN.bonusPerExtra;
  state.score += gained;
  const label = state.chain > 1 ? `+${gained}  CHAIN x${state.chain}` : `+${gained}`;
  addFloat(state, w.x, w.y - 10, label, '#ffd76a', state.chain > 1 ? 26 : 22);
  burst(state, w.x, w.y, '#ffb020', isHerald ? 40 : 16, 260);
  burst(state, w.x, w.y, '#ff7a1a', 8, 160);
  state.events.push(EVENT_BURN);
  if (isHerald) {
    for (let i = 0; i < 3; i += 1) spawnOrb(state, true);
    addFloat(state, w.x, w.y - 44, 'HERALD PADAM! +500', '#ffe9a8', 30);
  }
  if (w.kind === 'splitter') {
    spawnWisp(state, 'small', w.x - 18, w.y - 10);
    spawnWisp(state, 'small', w.x + 18, w.y + 10);
  }
}

function updateCombo(state, dt) {
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  state.mult = Math.min(GRAZE.comboMaxMult, 1 + Math.floor(state.combo / GRAZE.comboStep));
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) state.chain = 0;
  }
}

// Satu langkah simulasi. `steer` = arah gerak ternormalisasi {x, y} atau null.
export function stepWorld(state, steer, dt = STEP) {
  if (state.over) {
    updateParticles(state, dt);
    return;
  }
  state.time += dt;
  const c = state.comet;

  // --- gerak komet: akselerasi ke arah steer, drag, lalu pantul lembut di tepi.
  if (steer) {
    c.vx += steer.x * COMET.accel * dt;
    c.vy += steer.y * COMET.accel * dt;
  }
  const drag = Math.max(0, 1 - COMET.drag * dt);
  c.vx *= drag;
  c.vy *= drag;
  const speed = Math.hypot(c.vx, c.vy);
  if (speed > COMET.maxSpeed) {
    c.vx = (c.vx / speed) * COMET.maxSpeed;
    c.vy = (c.vy / speed) * COMET.maxSpeed;
  }
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  const m = 26;
  if (c.x < m) { c.x = m; c.vx = Math.abs(c.vx) * 0.4; }
  if (c.x > VIEW.width - m) { c.x = VIEW.width - m; c.vx = -Math.abs(c.vx) * 0.4; }
  if (c.y < m + 44) { c.y = m + 44; c.vy = Math.abs(c.vy) * 0.4; }
  if (c.y > VIEW.height - m) { c.y = VIEW.height - m; c.vy = -Math.abs(c.vy) * 0.4; }

  // --- jejak: simpan posisi kepala tiap langkah, buang yang sudah tua.
  // Titik hanya panas bila komet melaju saat meletakkannya (lihat COMET.hotSpeed).
  const layingHot = Math.hypot(c.vx, c.vy) > COMET.hotSpeed;
  state.trail.unshift({ x: c.x, y: c.y, age: 0, hot: layingHot });
  for (let i = 0; i < state.trail.length; i += 1) state.trail[i].age += dt;
  while (state.trail.length > 0 && state.trail[state.trail.length - 1].age > COMET.trailLife) {
    state.trail.pop();
  }

  if (state.invuln > 0) state.invuln -= dt;
  if (state.flash > 0) state.flash -= dt * 2.4;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
  updateCombo(state, dt);

  // --- fase wave: intro -> aktif (spawn) -> bersih -> wave berikut.
  if (state.wavePhase === 'intro') {
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) state.wavePhase = 'active';
  } else if (state.wavePhase === 'active') {
    if (state.spawnLeft > 0 && state.wisps.length < state.plan.maxAlive) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnWisp(state, pickKind(state));
        state.spawnLeft -= 1;
        state.spawnTimer = state.plan.spawnInterval;
      }
    }
    if (state.spawnLeft === 0 && state.wisps.length === 0) {
      state.wavePhase = 'clear';
      state.waveTimer = 1.6;
      state.stats.wavesCleared += 1;
      const bonus = WAVE_CLEAR_BONUS_PER_WAVE * state.wave;
      state.score += bonus;
      addFloat(state, VIEW.width / 2, 400, `BONUS WAVE +${bonus}`, '#7dffb0', 28);
      state.events.push(EVENT_CLEAR);
    }
  } else if (state.wavePhase === 'clear') {
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) startWave(state, state.wave + 1);
  }

  // --- orb: spawn berkala, kedaluwarsa, dimakan kepala komet.
  state.orbTimer -= dt;
  if (state.orbTimer <= 0) {
    if (state.orbs.length < ORB.maxOnField) spawnOrb(state);
    state.orbTimer = ORB.spawnEvery;
  }
  for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
    const o = state.orbs[i];
    o.life -= dt;
    if (o.life <= 0) { state.orbs.splice(i, 1); continue; }
    if (dist2(o.x, o.y, c.x, c.y) < (COMET.radius + o.radius + 4) * (COMET.radius + o.radius + 4)) {
      const gained = (o.gold ? ORB.goldScore : ORB.score) * state.mult;
      state.score += gained;
      state.stats.orbs += 1;
      addFloat(state, o.x, o.y - 14, `+${gained}`, o.gold ? '#ffb020' : '#ffe066', o.gold ? 28 : 22);
      burst(state, o.x, o.y, '#ffe066', o.gold ? 14 : 8, 180);
      state.events.push(o.gold ? EVENT_GOLD : EVENT_ORB);
      state.orbs.splice(i, 1);
    }
  }

  // --- wisp: kejar kepala, jaga jarak satu sama lain, cek jejak / graze / tabrakan.
  for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
    const w = state.wisps[i];
    if (w.grazeCd > 0) w.grazeCd -= dt;
    if (w.flash > 0) w.flash -= dt;
    const dx = c.x - w.x;
    const dy = c.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    let tx = dx / d;
    let ty = dy / d;
    if (w.kind === 'swift') {
      w.wobble += dt * 5;
      const perp = Math.sin(w.wobble) * 0.45;
      const nx = tx - ty * perp;
      const ny = ty + tx * perp;
      const nl = Math.hypot(nx, ny) || 1;
      tx = nx / nl;
      ty = ny / nl;
    }
    w.vx += (tx * w.speed - w.vx) * Math.min(1, dt * 3.2);
    w.vy += (ty * w.speed - w.vy) * Math.min(1, dt * 3.2);
    // Pisah dari wisp lain supaya gerombolan tidak menumpuk.
    for (let j = 0; j < state.wisps.length; j += 1) {
      if (j === i) continue;
      const o = state.wisps[j];
      const ox = w.x - o.x;
      const oy = w.y - o.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.01 && od < WISP.separateRadius) {
        w.vx += (ox / od) * WISP.separatePush * dt;
        w.vy += (oy / od) * WISP.separatePush * dt;
      }
    }
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    const wm = 20;
    if (w.x < wm) w.x = wm;
    if (w.x > VIEW.width - wm) w.x = VIEW.width - wm;
    if (w.y < wm + 40) w.y = wm + 40;
    if (w.y > VIEW.height - wm) w.y = VIEW.height - wm;

    // Sentuh jejak PANAS -> terbakar. Titik dingin (komet diam) tidak membakar.
    // Cek tiap titik jejak (stride 1, jejak pendek).
    let burned = false;
    for (let t = 0; t < state.trail.length; t += 1) {
      const p = state.trail[t];
      if (p.age < 0.03 || !p.hot) continue;
      const reach = w.radius + trailWidthAt(p.age) / 2;
      if (dist2(p.x, p.y, w.x, w.y) < reach * reach) {
        burnWisp(state, i);
        burned = true;
        break;
      }
    }
    if (burned) continue;

    // Graze: dekat tapi belum menyentuh kepala.
    const headDist = Math.hypot(c.x - w.x, c.y - w.y);
    const touchDist = COMET.radius + w.radius * 0.75;
    if (headDist < GRAZE.radius && headDist > touchDist && w.grazeCd <= 0 && state.invuln <= 0) {
      w.grazeCd = GRAZE.perWispCooldown;
      state.combo += 1;
      state.comboTimer = GRAZE.comboWindow;
      state.stats.grazes += 1;
      const gained = GRAZE.score * state.mult;
      state.score += gained;
      addFloat(state, c.x, c.y - 30, `GRAZE +${gained}`, '#c9b8ff', 19);
      state.events.push(EVENT_GRAZE);
    }

    // Tabrakan kepala: nyawa berkurang, alasan kematian selalu jelas.
    if (headDist < touchDist && state.invuln <= 0) {
      state.lives -= 1;
      state.combo = 0;
      state.comboTimer = 0;
      state.invuln = COMET.invulnSeconds;
      state.flash = 1;
      state.shake = 16;
      state.deathReason = w.kind === 'herald' ? TEXT.deathHerald : TEXT.deathWisp;
      burst(state, c.x, c.y, '#ff5a4d', 26, 320);
      burst(state, c.x, c.y, '#ffb020', 16, 220);
      state.events.push(EVENT_DEATH);
      // Wisp di sekitar kepala ikut terbakar supaya pemain bisa bangkit.
      for (let j = state.wisps.length - 1; j >= 0; j -= 1) {
        const o = state.wisps[j];
        if (o.kind !== 'herald' && dist2(o.x, o.y, c.x, c.y) < 190 * 190) {
          state.wisps.splice(j, 1);
          burst(state, o.x, o.y, '#ffb020', 10, 200);
        }
      }
      if (state.lives <= 0) {
        state.over = true;
        if (state.score > state.best) state.best = state.score;
        state.events.push(EVENT_OVER);
      }
      break;
    }
  }

  updateParticles(state, dt);
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) { state.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.max(0, 1 - dt * 2);
    p.vy *= Math.max(0, 1 - dt * 2);
  }
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const f = state.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
}

// Wisp yang paling dekat dengan kepala — ancaman yang harus paling kontras.
export function nearestWisp(state) {
  let bestWisp = null;
  let bestD = Infinity;
  for (const w of state.wisps) {
    const d = dist2(w.x, w.y, state.comet.x, state.comet.y);
    if (d < bestD) { bestD = d; bestWisp = w; }
  }
  return bestWisp;
}
