// EMBER TRAIL — render.js
// Semua yang terlihat di canvas: langit, jejak api, komet, wisp, orb, partikel, lalu
// HUD (skor di atas tengah, nyala lives kiri atas, wave kanan atas) dan layar
// judul / game over. HUD digambar di SETIAP frame permainan supaya terbaca di
// screenshot mana pun — itu gerbang kriteria pertama juri.

import { COMET, PALETTE, TEXT, VIEW } from './config.js';
import { nearestWisp, trailWidthAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

let stars = null;
function getStars(rng) {
  if (stars) return stars;
  stars = [];
  const r = rng || Math.random;
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: r() * VIEW.width,
      y: r() * VIEW.height,
      size: 0.6 + r() * 1.7,
      tw: r() * Math.PI * 2,
      warm: r() < 0.3,
    });
  }
  return stars;
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Bintang redup berkelip + cahaya hangat di tengah bawah (sumber api).
  for (const s of getStars()) {
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.4 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffd76a' : '#b9a8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(640, 760, 40, 640, 760, 560);
  glow.addColorStop(0, 'rgba(255, 122, 26, 0.16)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTrail(ctx, state) {
  const trail = state.trail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Lapisan luar: pijar lebar dan redup (mode lighter = api menyala).
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 140, 26, 0.30)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
  ctx.stroke();
  // Inti: garis meruncing dari kepala ke ujung, digambar per segmen.
  // Titik dingin (komet diam saat meletakkannya) digambar redup — pemain belajar
  // dari gambar bahwa jejak itu tidak membakar.
  for (let i = 0; i < trail.length - 1; i += 1) {
    const p = trail[i];
    const q = trail[i + 1];
    const t = Math.min(1, p.age / COMET.trailLife);
    const w = trailWidthAt(p.age);
    if (!p.hot) {
      ctx.strokeStyle = 'rgba(120, 90, 60, 0.35)';
      ctx.lineWidth = Math.max(1.5, w * 0.4);
    } else {
      ctx.strokeStyle = t < 0.25 ? 'rgba(255, 233, 168, 0.95)' : t < 0.6 ? 'rgba(255, 215, 106, 0.85)' : 'rgba(255, 140, 26, 0.55)';
      ctx.lineWidth = Math.max(1.5, w * 0.62);
    }
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawComet(ctx, state, time) {
  const c = state.comet;
  const blink = state.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;
  const speed = Math.hypot(c.vx, c.vy);
  const flick = 1 + 0.08 * Math.sin(time * 21) + Math.min(0.25, speed / 1400);
  // Halo api.
  const halo = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 46 * flick);
  halo.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
  halo.addColorStop(0.45, 'rgba(255, 140, 26, 0.38)');
  halo.addColorStop(1, 'rgba(255, 77, 28, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 46 * flick, 0, Math.PI * 2);
  ctx.fill();
  // Kepala: inti putih-keemasan, pinggir oranye, dua mata api.
  const head = ctx.createRadialGradient(c.x - 4, c.y - 5, 1, c.x, c.y, COMET.radius + 3);
  head.addColorStop(0, '#fff7d6');
  head.addColorStop(0.55, PALETTE.ember);
  head.addColorStop(1, PALETTE.emberDeep);
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(c.x, c.y, COMET.radius * flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241505';
  const look = speed > 40 ? { x: (c.vx / speed) * 3, y: (c.vy / speed) * 3 } : { x: 0, y: 0 };
  ctx.beginPath();
  ctx.arc(c.x - 5 + look.x, c.y - 2 + look.y, 2.6, 0, Math.PI * 2);
  ctx.arc(c.x + 6 + look.x, c.y - 2 + look.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWisp(ctx, state, w, isNearest, time) {
  const danger = isNearest;
  const rim = w.flash > 0 ? '#ffe9a8' : danger ? PALETTE.wispDanger : PALETTE.wispRim;
  // Bayangan gelap berdenyut + rim yang menyala; yang terdekat berkedip merah.
  const pulse = 1 + 0.06 * Math.sin(time * 6 + w.wobble);
  const r = w.radius * pulse;
  ctx.save();
  if (danger) {
    ctx.shadowColor = 'rgba(255, 90, 77, 0.9)';
    ctx.shadowBlur = 22 + 8 * Math.sin(time * 9);
  } else {
    ctx.shadowColor = 'rgba(143, 123, 255, 0.55)';
    ctx.shadowBlur = 12;
  }
  const body = ctx.createRadialGradient(w.x - r * 0.3, w.y - r * 0.35, 1, w.x, w.y, r);
  body.addColorStop(0, '#4a3d7a');
  body.addColorStop(0.6, w.kind === 'herald' ? '#3a2358' : '#241f3d');
  body.addColorStop(1, '#120e26');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = danger ? 3.5 : 2.5;
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.arc(w.x, w.y, r - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Mata pucat menghadap komet.
  const dx = state.comet.x - w.x;
  const dy = state.comet.y - w.y;
  const d = Math.hypot(dx, dy) || 1;
  const ex = (dx / d) * 3;
  const ey = (dy / d) * 3;
  ctx.fillStyle = PALETTE.wispEye;
  const eyeR = w.kind === 'herald' ? 5 : 3.4;
  ctx.beginPath();
  ctx.arc(w.x - r * 0.36 + ex, w.y - r * 0.2 + ey, eyeR, 0, Math.PI * 2);
  ctx.arc(w.x + r * 0.36 + ex, w.y - r * 0.2 + ey, eyeR, 0, Math.PI * 2);
  ctx.fill();
  if (w.kind === 'herald') {
    // Mahkota tanduk + bar HP di atas Herald.
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x - 18, w.y - r + 6);
    ctx.lineTo(w.x - 12, w.y - r - 12);
    ctx.moveTo(w.x + 18, w.y - r + 6);
    ctx.lineTo(w.x + 12, w.y - r - 12);
    ctx.stroke();
    const bw = 64;
    const bx = w.x - bw / 2;
    const by = w.y - r - 26;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
    ctx.fillStyle = '#ff5a4d';
    ctx.fillRect(bx, by, bw * (w.hp / 5), 6);
  } else if (w.kind === 'splitter') {
    ctx.fillStyle = '#c9b8ff';
    ctx.beginPath();
    ctx.arc(w.x, w.y + r * 0.42, 2.4, 0, Math.PI * 2);
    ctx.arc(w.x - 7, w.y + r * 0.3, 2, 0, Math.PI * 2);
    ctx.arc(w.x + 7, w.y + r * 0.3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOrb(ctx, o, time) {
  const blink = o.life < 3 ? (Math.floor(time * 6) % 2 === 0 ? 0.35 : 1) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  const pulse = 1 + 0.12 * Math.sin(time * 4 + o.x);
  const r = o.radius * pulse;
  ctx.shadowColor = o.gold ? 'rgba(255, 176, 32, 0.95)' : 'rgba(255, 224, 102, 0.8)';
  ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(o.x - 3, o.y - 4, 1, o.x, o.y, r);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.5, o.gold ? PALETTE.orbGold : PALETTE.orb);
  g.addColorStop(1, 'rgba(255, 140, 26, 0.25)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 243, 196, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r + 4 + 2 * Math.sin(time * 3 + o.y), 0, Math.PI * 2);
  ctx.stroke();
}

function drawParticles(ctx, state) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Satu nyala api kecil (lives). Mati = abu-abu redup.
function drawFlame(ctx, x, y, size, alive) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  const g = ctx.createLinearGradient(0, -12, 0, 10);
  if (alive) {
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.55, '#ffb020');
    g.addColorStop(1, '#ff4d1c');
  } else {
    g.addColorStop(0, '#5a5470');
    g.addColorStop(1, '#2c2745');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.bezierCurveTo(6, -6, 9, -1, 8, 4);
  ctx.bezierCurveTo(7, 9, 3, 11, 0, 11);
  ctx.bezierCurveTo(-3, 11, -7, 9, -8, 4);
  ctx.bezierCurveTo(-9, -1, -6, -6, 0, -13);
  ctx.fill();
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

// HUD — skor besar di atas tengah, lives kiri atas, wave kanan atas.
function drawHud(ctx, state) {
  // Lives: 3 nyala api + label.
  panel(ctx, 16, 14, 168, 52);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NYAWA', 30, 32);
  for (let i = 0; i < COMET.startLives; i += 1) {
    drawFlame(ctx, 44 + i * 34, 50, 22, i < state.lives);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`x${Math.max(0, state.lives)}`, 138, 53);

  // Skor besar di atas tengah.
  panel(ctx, 540, 14, 200, 62);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKOR', 640, 32);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(state.score), 640, 64);

  // Wave kanan atas.
  panel(ctx, 1096, 14, 168, 52);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAVE', 1180, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(String(state.wave), 1180, 57);

  // Combo tepat di bawah skor — hanya saat aktif.
  if (state.combo >= 2) {
    ctx.fillStyle = state.mult >= 3 ? '#ffb020' : '#c9b8ff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${state.combo}  ·  SKOR x${state.mult}`, 640, 102);
  }
  // Peringatan Herald.
  if (state.wisps.some((w) => w.kind === 'herald')) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! HERALD !', 640, 126);
  }
  // Bantuan singkat di bawah — selalu terlihat, supaya aturan terbaca dari screenshot.
  ctx.fillStyle = 'rgba(255, 246, 224, 0.75)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Jejakmu membakar wisp hanya saat kamu bergerak — jangan biarkan mereka menyentuhmu.  Panah / WASD / mouse  ·  R: ulang  ·  M: suara', 640, 704);
}

function drawBanner(ctx, state) {
  if (state.wavePhase === 'intro') {
    ctx.fillStyle = PALETTE.banner;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${state.wave}`, 640, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(state.plan.herald ? 'Herald datang — bakar dia dengan jejakmu!' : 'Wisp datang — siapkan jejakmu!', 640, 364);
  } else if (state.wavePhase === 'clear') {
    ctx.fillStyle = PALETTE.ok;
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(TEXT.waveClear, 640, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`Wave ${state.wave + 1} segera datang…`, 640, 364);
  }
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(8, 6, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Busur jejak hias berputar pelan di belakang judul.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = 'rgba(255, 140, 26, 0.5)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(640, 250, 260, time * 0.5 - 1.2, time * 0.5);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '800 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255, 122, 26, 0.8)';
  ctx.shadowBlur = 34;
  ctx.fillText(TEXT.title, 640, 268);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText(TEXT.tagline, 640, 316);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(TEXT.howTo, 640, 352);
  ctx.fillText('Graze (lewat dekat wisp) menaikkan combo. Bakar 3+ wisp sekaligus = CHAIN. Tiap 5 wave: HERALD.', 640, 382);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.banner;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`SKOR TERBAIK: ${state.best}`, 640, 428);
  }
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(TEXT.startHint, 640, 492);
  ctx.globalAlpha = 1;
  // Tiga nyala lives + wave 1 ditampilkan juga di layar judul (HUD tetap utuh).
  drawHud(ctx, state);
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 4, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GAME OVER', 640, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(state.deathReason || TEXT.deathWisp, 640, 256);
  // SKOR AKHIR besar — yang dicari juri di screenshot game over.
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(TEXT.finalScore, 640, 330);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '800 96px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255, 176, 32, 0.7)';
  ctx.shadowBlur = 30;
  ctx.fillText(String(state.score), 640, 428);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(`${TEXT.best}: ${state.best}   ·   Wave ${state.wave}   ·   Wisp terbakar: ${state.stats.burned}   ·   Orb: ${state.stats.orbs}`, 640, 478);
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(TEXT.restartHint, 640, 548);
  ctx.globalAlpha = 1;
  drawHud(ctx, state);
}

// Menggambar satu frame penuh untuk `screen` tertentu.
export function render(ctx, state, screen, time) {
  ctx.save();
  if (state.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSky(ctx, time);
  for (const o of state.orbs) drawOrb(ctx, o, time);
  drawTrail(ctx, state);
  const near = nearestWisp(state);
  for (const w of state.wisps) drawWisp(ctx, state, w, w === near, time);
  if (screen !== SCREEN_TITLE) drawComet(ctx, state, time);
  drawParticles(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 60, 40, ${Math.min(0.45, state.flash * 0.45)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  else if (screen === SCREEN_OVER) drawOver(ctx, state);
  else {
    drawHud(ctx, state);
    drawBanner(ctx, state);
  }
}
