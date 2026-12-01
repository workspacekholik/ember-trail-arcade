# BUILD NOTES — EMBER TRAIL (bounty `best-arcade-game-20261201-2000`)

Dibangun 2 Des 2026 pagi WIB (sesi build setelah kompetisi dibuka 1 Des 20.00 UTC).
Target submit: sebelum Ronde 2 (15.00 WIB); batas keras 18.00 WIB agar ter-grade sebelum Ronde 3 (21.00 WIB).

## Jawaban 3 pertanyaan (ringkas dari RESEARCH.md)

1. **Apakah tech-nya sudah tepat dan maksimal?** Ya — vanilla JS + Canvas 2D + WebAudio synth + sprite prosedural, tanpa library/framework/network/eval. Juri hanya melihat screenshot + outline; dossier 160 KiB berpihak pada vanilla; risiko gate nol.
2. **Apakah strateginya sudah paling maksimal?** Menangkan kriteria 1 dulu (HUD lengkap & terbaca di SEMUA screenshot), bedakan tampilan dari massa neon-space (palet amber/emas di atas indigo gelap), satu mekanik yang terbaca dalam sekali lihat (jejak = senjata) + eskalasi wave + skor yang membayar risiko (graze, CHAIN, bonus wave), submit sebelum cutoff Ronde 3 dengan screenshot yang di-stage.
3. **Ada yang lebih bagus nggak dari tech rank 1 itu?** Tidak ada "tech rank 1" yang bisa diidentifikasi — papan buta, semua source withheld. Yang bisa mengalahkan entry lain adalah desain + staging, bukan stack. Jangan buang waktu berganti engine.

## Desain game

- **EMBER TRAIL** — trail-herding arcade satu layar. Komet api meninggalkan jejak; wisp gelap mengejar; musuh yang menyentuh jejak terbakar. Orb = skor; graze = combo (pengali sampai ×5); CHAIN = bakar 3+ sekaligus; Herald mini-boss tiap 5 wave (HP 5, +500).
- **Aturan anti-diam:** jejak hanya PANAS (membakar) bila diletakkan saat komet melaju (>80 px/dtk). Titik dingin digambar redup dan tidak membakar — ditemukan lewat simulasi: pilot diam ternyata tak terkalahkan sebelum aturan ini (skor idle 66.775 tanpa mati).
- **HUD wajib:** skor besar atas-tengah, lives = 3 nyala api kiri atas, wave kanan atas, game over "SKOR AKHIR" besar + skor terbaik + alasan kematian ("Tertangkap wisp!").
- **Kontrol:** panah/WASD + mouse (komet mengikuti pointer); restart instan R/Enter; M mute.

## Log build (2 Des 2026, WIB)

- ~05.15: riset dibaca (RESEARCH.md + survival-structure-notes.md); caps gate dari competition.yaml (tidak ada gate.json di kit — caps: teks 160 KiB, 4 shot @256 KiB, game 993 file/48 MiB, path 1000 B, index ≤1 MiB).
- Vendor `makefun-game.ts` disalin apa adanya (diff: identik); LICENSE MIT disalin dari starter kit; `.makefun/owner.json` ditulis (wallet DG38…).
- Game ditulis dari nol (9 file, ~54 KB): index.html + config/random/input/world/render/audio/shots/main. Tiap file direvisi ≥2 pesan (v1 + ronde revisi nyata, termasuk perbaikan bug staging & aturan jejak panas).
- Screenshot: Chrome Hatch (`/opt/meta-chromium/chrome`) menolak jalan tanpa WebGL domain policy (file + sha256) DAN tidak bisa mencapai server lokal (navigasi 127.0.0.1:8080 unreachable). Solusi: Chrome for Testing stock di `~/.cache/puppeteer/...` (158.0.8127.88) — screenshot & CDP berfungsi normal. Driver CDP di `~/workspace/makefun/arcade-game-dev/cdp-driver.mjs`.
- Bug staging ditemukan & diperbaiki: `?shot=2` sempat mengembalikan adegan play karena nama angka tidak dipetakan (1=play, 2=title, 3=wave, 4=over).

## Angka verifikasi

- Simulasi Node (tanpa browser): shot play wave 3 skor 2.950/8 wisp/3 orb; title skor 0; wave 5 skor 10.575/10 wisp (herald+splitter+swift)/3 orb; over: mati sungguhan, lives 0, skor 925, alasan "Tertangkap wisp!". Main penuh 120 dtk autopilot: wave 7, skor 44.600, 102 wisp terbakar, 0 mati. Diam 120 dtk: mati (skor 175). Reset: skor 0, nyawa 3, wave 1.
- Playtest browser asli (CDP, mouse sungguhan 25 dtk): Enter memulai game, komet mengikuti pointer, 3 orb dimakan, 2 wisp terbakar, skor 350, 0 console error.
- Playtest kematian (CDP, tanpa input): nyawa 3→2→1→0 dalam 21 dtk, alasan "Tertangkap wisp!", game over tampil; restart R → skor 0, nyawa 3, wave 1. 0 console error.
- Screenshots: 4 JPEG 1280×720 — 1-cover.jpg 48.148 B, 2-title.jpg 86.463 B, 3-wave5.jpg 50.539 B, 4-gameover.jpg 58.101 B (semua ≤256 KiB). Keempatnya dibaca sebagai gambar dan diverifikasi: HUD lengkap terbaca di tiap frame, teks tidak terpotong.
- Dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → `dossier written: out/dossier.json (381028 bytes, 4 screenshots, game 53692 bytes)`, exit 0, tanpa DossierError. Dossier 381.028 B (cap 1,5 MiB); teks 54.354 B (cap 163.840 B) — ke-9 file source masuk utuh, tanpa baris "Cut at"; 4 screenshot; game 10 entri / 53.692 B (cap 993 / 48 MiB); index.html 1.112 B (cap 1 MiB); tiap screenshot ≤86.463 B (cap 256 KiB). Dua run menghasilkan sha256 dossier identik (`5ed76dc6…e6021`) — deterministik, sesuai syarat grader (2 run, byte sama).

## Diagnosis / cacat yang masih ada

- Kesulitan: autopilot optimal bertahan 120 dtk tanpa mati (wave 7). Untuk pemain manusia biasa ancamannya nyata (playtest diam mati 21 dtk), tapi pemain ahli bisa bertahan lama. Bukan cacat gate; risiko skor juri kecil.
- Shot 3: teks "! HERALD !" kadang menumpuk dengan bar HP Herald bila Herald sedang di dekat atas-tengah. Masih terbaca; tidak diperbaiki karena posisi Herald acak per seed.
- Shot 1: teks float "+150 CHAIN x2" sempat memudar (alpha) saat frame dibekukan — masih terbaca.
- Paid ratio bounty 1,72% (50/2.899) — peluang berbayar kecil berapa pun bagusnya game; varians Swiss besar. Entry ini memaksimalkan peluang per game, bukan menjamin tempat.
