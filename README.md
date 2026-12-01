# EMBER TRAIL — arcade jejak api

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/workspacekholik/ember-trail-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/workspacekholik/ember-trail-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

> Catatan: nama repo proposal `ember-trail-arcade` — parent boleh menggantinya saat membuat repo GitHub (sesuaikan juga badge di atas).

Game arcade satu layar: kamu mengendalikan komet api yang meninggalkan jejak cahaya. Wisp gelap mengejarmu — **jejakmu adalah senjatamu**. Musuh yang menyentuh jejakmu terbakar. Satu aturan, sepuluh detik: **jangan sentuh musuh — tapi biarkan mereka menyentuh jejakmu.**

## Cara main

- **Panah / WASD / mouse** — gerakkan komet (komet mengikuti pointer)
- **Jejak panas** — jejak hanya membakar saat kamu bergerak; diam = jejak dingin, wisp bisa mendekat
- **Makan orb cahaya** — +50 (orb emas +250)
- **Graze** — lewat dekat wisp tanpa tertabrak: +25 dan combo naik
- **CHAIN** — bakar 3+ wisp dengan satu jejak: bonus tiap musuh ekstra
- **R / Enter** — restart instan · **M** — suara

## Eskalasi

- Tiap wave: wisp lebih banyak, lebih cepat, dan lebih padat.
- Wave 3+: **wisp cepat** (kecil, berliuk). Wave 4+: **wisp pembelah** (mati jadi 2 wisp kecil).
- Tiap 5 wave: **Herald** — mini-boss besar ber-HP 5 dengan bar HP; padamkan dia untuk +500 dan 3 orb emas.

## Menang & kalah

- **Skor** membayar risiko: orb × pengali combo (sampai ×5), graze, CHAIN, dan bonus tiap wave bersih.
- **Kalah:** wisp menyentuh kepala komet — 3 nyawa, lalu GAME OVER dengan SKOR AKHIR. Alasan kematian selalu ditulis ("Tertangkap wisp!" / "Herald menangkapmu!").

## Teknologi

Vanilla JavaScript + Canvas 2D + WebAudio synth, ES modules, tanpa library, tanpa build step, tanpa network, tanpa file gambar/audio — semua sprite digambar dari kode, semua suara disintesis. Buka `game/index.html` di desktop Chrome dan langsung main.

## Struktur source

| File | Tugas |
|---|---|
| `game/index.html` | Satu canvas 1280×720 + script module |
| `game/src/config.js` | Semua angka penyeimbang & palet |
| `game/src/random.js` | RNG ber-seed (deterministik) |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/world.js` | Komet/jejak/wisp/orb/wave/Herald + aturan menang/kalah |
| `game/src/render.js` | Gambar canvas + HUD (skor, lives, wave, game over) |
| `game/src/audio.js` | Suara WebAudio synth |
| `game/src/shots.js` | Staging screenshot deterministik (`?shot=1..4&seed=…`) |
| `game/src/main.js` | Loop 60fps fixed-step + layar judul/main/game over |
| `main.ts` | Hand-in: salin game + screenshots ke /output, tulis dossier.json |
| `vendor/makefun-game.ts` | Library dossier resmi make.fun (tidak diubah) |

Screenshot diambil deterministik: `?shot=1` cover mid-play wave 3, `?shot=2` judul, `?shot=3` wave 5 + Herald, `?shot=4` game over — masing-masing dibekukan lewat `window.__shotReady`.

Verifikasi (2 Des 2026): simulasi Node + playtest browser asli (CDP) — skor naik, wave naik, kematian beralasan + restart instan R, 0 console error. Dossier lokal lolos: 381.028 B, teks 54.354 B (9 file utuh), 4 screenshot, deterministik 2 run. Detail lengkap: [BUILD_NOTES.md](BUILD_NOTES.md).
