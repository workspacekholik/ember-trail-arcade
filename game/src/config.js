// EMBER TRAIL — config.js
// Satu-satunya tempat angka penyeimbang dan palet tinggal. Mengubah rasa game
// (kecepatan, jumlah musuh, skor) cukup di sini; logika di file lain tidak disentuh.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// Palet: amber / emas hangat di atas indigo gelap. Sengaja BUKAN neon cyan/magenta
// yang dipakai sepertiga field kontes — mata langsung tahu mana api, mana gelap.
export const PALETTE = {
  skyTop: '#141436',
  skyBottom: '#0b0b26',
  groundGlow: '#1c1440',
  ember: '#ffb020',
  emberHot: '#ffe9a8',
  emberDeep: '#ff7a1a',
  emberRed: '#ff4d1c',
  trailCore: '#ffd76a',
  trailEdge: '#ff8c1a',
  wispBody: '#241f3d',
  wispRim: '#8f7bff',
  wispEye: '#f4f0ff',
  wispDanger: '#ff5a4d',
  orb: '#ffe066',
  orbGold: '#ffb020',
  orbRing: '#fff3c4',
  text: '#fff6e0',
  textDim: '#c9b8ff',
  hudPanel: 'rgba(12, 10, 38, 0.62)',
  hudLine: 'rgba(255, 176, 32, 0.55)',
  banner: '#ffd76a',
  danger: '#ff5a4d',
  ok: '#7dffb0',
};

// Komet (pemain).
export const COMET = {
  radius: 15,
  accel: 2600,
  maxSpeed: 350,
  drag: 2.6,
  // Jejak hidup 1,7 detik; titik baru tiap langkah. Lebar kepala 30 -> ujung 4.
  // Jejak hanya PANAS (membakar) bila diletakkan saat komet melaju — komet yang
  // diam tidak boleh jadi perisai api: titik dingin tidak membakar apa pun.
  trailLife: 1.7,
  trailHeadWidth: 30,
  trailTailWidth: 4,
  hotSpeed: 80,
  invulnSeconds: 2.5,
  startLives: 3,
};

// Wisp (musuh). Tiga jenis; yang baru muncul seiring wave naik.
export const WISP = {
  normal: { radius: 17, speed: 96, score: 100, color: '#241f3d' },
  swift: { radius: 13, speed: 168, score: 150, color: '#1d1836' },
  splitter: { radius: 21, speed: 74, score: 150, color: '#2c2145' },
  small: { radius: 11, speed: 150, score: 75, color: '#241f3d' },
  herald: { radius: 34, speed: 130, score: 500, hp: 5, color: '#31204d' },
  // Jarak pisah antar wisp supaya tidak menumpuk jadi satu gumpalan.
  separateRadius: 46,
  separatePush: 130,
};

// Orb cahaya (makanan skor).
export const ORB = {
  radius: 11,
  goldRadius: 14,
  score: 50,
  goldScore: 250,
  spawnEvery: 2.4,
  maxOnField: 5,
  lifeSeconds: 14,
  goldChance: 0.14,
};

// Graze: lewat dekat musuh tanpa tertabrak. Makin berani, makin besar combo.
export const GRAZE = {
  radius: 54,
  score: 25,
  perWispCooldown: 1.0,
  comboWindow: 3.0,
  // Pengali skor dari combo: 1 + floor(combo / 4), maks 5.
  comboStep: 4,
  comboMaxMult: 5,
};

// Satu jejak yang membakar beberapa musuh sekaligus = CHAIN.
export const CHAIN = { window: 1.5, bonusPerExtra: 50 };

// Bonus tiap wave yang dibersihkan: skor membayar progres, bukan cuma bertahan.
export const WAVE_CLEAR_BONUS_PER_WAVE = 100;

// Tuning wave: jumlah, kecepatan, dan jenis musuh per wave.
export function wavePlan(wave) {
  const total = 3 + wave * 2;
  const swiftChance = wave >= 3 ? Math.min(0.45, 0.12 + wave * 0.04) : 0;
  const splitterChance = wave >= 4 ? Math.min(0.3, 0.06 + wave * 0.03) : 0;
  const herald = wave % 5 === 0;
  return {
    total,
    spawnInterval: Math.max(0.4, 1.15 - wave * 0.08),
    maxAlive: Math.min(18, 5 + wave),
    speedBonus: Math.min(130, (wave - 1) * 12),
    swiftChance,
    splitterChance,
    herald,
  };
}

// Teks yang selalu sama di mana pun dipakai (judul, bantuan, game over).
export const TEXT = {
  title: 'EMBER TRAIL',
  tagline: 'Jangan sentuh musuh — biarkan mereka menyentuh jejakmu.',
  howTo: 'Panah / WASD / mouse: gerakkan komet api. Jejakmu membakar wisp — tapi hanya saat kamu bergerak. Makan orb, graze untuk combo.',
  startHint: 'Tekan ENTER atau klik untuk mulai',
  restartHint: 'Tekan R atau ENTER untuk main lagi',
  deathWisp: 'Tertangkap wisp!',
  deathHerald: 'Herald menangkapmu!',
  finalScore: 'SKOR AKHIR',
  best: 'TERBAIK',
  waveClear: 'WAVE BERSIH!',
  heraldName: 'HERALD',
};
