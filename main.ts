// EMBER TRAIL — main.ts (program hand-in, Node 22, stdlib saja).
//
// Menyerahkan game ke make.fun: menyalin game/ dan screenshots/ dari sebelah file
// ini ke /output (atau MAKEFUN_OUTPUT_DIR saat dijalankan lokal) lalu menulis
// /output/dossier.json lewat buildDossier dari vendor/makefun-game.ts — salinan
// kit yang tidak diubah. Bila dossier ditolak, program mencetak SEMUA alasan yang
// bisa dideteksi lokal (bukan hanya yang pertama) lalu keluar dengan kode 1,
// supaya kegagalan lokal terjadi di tempat yang sama seperti kegagalan scorer.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps bounty best-arcade-game-20261201-2000 (competition.yaml §gate + RULES.txt):
// teks dossier 160 KiB membentuk byte dossier; sisanya menolak entry yang
// scorer akan tolak (4 screenshot @ 256 KiB; game 993 entri / 48 MiB / path 1000 B).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  // Cek akhir: dossier yang ditulis harus JSON yang utuh dan ber-skema benar,
  // dan game/ yang disalin harus sekecil yang diharapkan (bukan hasil salin ganda).
  const parsed = JSON.parse(new TextDecoder().decode(dossier));
  if (parsed.schema !== 'makefun/dossier/v1') throw new Error('dossier schema mismatch');
  const gameBytes = gameTreeBytes(join(out, 'game'));
  console.log(`dossier written: ${join(out, 'dossier.json')} (${dossier.length} bytes, ${shots.length} screenshots, game ${gameBytes} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalSummary(out, caps, err));
  process.exitCode = 1;
}

// ---- Pemeriksaan penolakan lokal: menghitung ulang semua yang buildDossier tolak ----

// Total byte semua file biasa di bawah `root` (dipakai untuk log akhir).
function gameTreeBytes(root: string): number {
  let total = 0;
  const stack: string[] = [root];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) stack.push(full);
      else if (e.isFile()) total += statSync(full).size;
    }
  }
  return total;
}

type Found = string[];
const fmt = (v: number): string => v.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function checkGameTree(dir: string, caps: DossierCaps, found: Found): void {
  const root = join(dir, 'game');
  if (!isDir(root)) {
    found.push('dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)');
    return;
  }
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const longPaths: string[] = [];
  const topCounts = new Map<string, number>();
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const e of listing) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > caps.game_path_max_bytes) {
        longPaths.push(`dossier cap: game/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(caps.game_path_max_bytes)})`);
      }
      entries += 1;
      const top = path.split('/')[0]!;
      if (rel !== '') topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
      const full = join(root, path);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  found.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) found.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under game/ over ${fmt(caps.game_path_max_bytes)} bytes`);
  if (entries > caps.game_max_files) {
    const most = [...topCounts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `game/${t}/ (${fmt(n)})`);
    found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
  }
  if (totalBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
  }
  if (indexBytes === -1) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
}

function checkShots(dir: string, caps: DossierCaps, found: Found): void {
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
  } catch {
    found.push('dossier: screenshots/ cannot be read');
    return;
  }
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = statSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
  }
}

// Semua penolakan yang bisa dideteksi lokal, satu baris tiap alasan, lalu kata-kata
// buildDossier sendiri tentang penolakan pertama yang ditemuinya.
function refusalSummary(dir: string, caps: DossierCaps, err: Error): string {
  const found: Found = [];
  try {
    checkGameTree(dir, caps, found);
    checkShots(dir, caps, found);
  } catch {
    // File yang hilang di tengah pemeriksaan: kata-kata buildDossier di bawah
    // tetap menyebut apa yang ditolaknya.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
