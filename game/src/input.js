// EMBER TRAIL — input.js
// Keyboard (panah / WASD) + mouse (komet mengikuti pointer). Satu tugas: mengubah
// peristiwa perangkat menjadi satu objek input yang dibaca world.js tiap langkah.

export const KEY = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

export function createInput(canvas) {
  // Sentuhan tidak boleh menggeser halaman — canvas adalah seluruh game.
  canvas.style.touchAction = 'none';
  const keys = new Set();
  const state = {
    keys,
    // Posisi pointer dalam koordinat canvas (1280x720), null bila belum pernah bergerak.
    pointer: { x: 640, y: 360 },
    pointerActive: false,
    pointerDown: false,
    // Dipakai main.js untuk "tekan sekali": mulai / restart / jeda.
    pressed: new Set(),
    anyKey: false,
  };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    return { x, y };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      state.pressed.add(event.code);
      state.anyKey = true;
    }
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.pointerDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    state.pointer = toCanvas(event);
    state.pointerActive = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    state.pointer = toCanvas(event);
    state.pointerActive = true;
    state.pointerDown = true;
    state.pressed.add('PointerDown');
  });
  canvas.addEventListener('pointerup', () => {
    state.pointerDown = false;
  });

  return state;
}

// Arah gerak dari keyboard, ternormalisasi. Nol bila tidak ada tombol arah.
export function keyboardSteer(input) {
  let x = 0;
  let y = 0;
  const k = input.keys;
  if (KEY.left.some((c) => k.has(c))) x -= 1;
  if (KEY.right.some((c) => k.has(c))) x += 1;
  if (KEY.up.some((c) => k.has(c))) y -= 1;
  if (KEY.down.some((c) => k.has(c))) y += 1;
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

// Apakah tombol / klik ini baru ditekan sejak frame terakhir dibaca.
export function consumePress(input, ...codes) {
  for (const code of codes) {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
  input.anyKey = false;
}
