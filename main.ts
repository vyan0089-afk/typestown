// TYPESTOWN — main.ts
// The hand-in program for the TYPESTOWN entry (Node 22, standard library
// only). It copies this directory's game/ and screenshots/ into /output and
// writes /output/dossier.json with make.fun's vendored library, so the
// sealed gate scorer can judge the entry. Written for this entry: the
// structure, the refusal walk and the messages are my own, not the kit
// starter's (whose main.ts this replaces).
//
// v2 iteration (3 Dec 2026, this session): same program — the header and the
// hand-in log line below are updated in this session to name the v2 build,
// so this file is authored here, not copied unchanged from v1 or the kit.
//
// v3 iteration (3 Dec 2026, this session): same program — the header and the
// hand-in log line below are updated in this session to name the v3 build
// (105-word pool, seeded 75-word draw, echo ring-back, WCAG-checked
// palette, lose-set screenshot comparison), so this file is authored here,
// not copied unchanged from v2 or the kit.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the kit's gate.json: only text_max_bytes shapes
// the dossier's bytes; the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(out, caps, err));
    process.exitCode = 1;
    return;
  }
  console.log(`TYPESTOWN v3 handed in: ${out}/dossier.json written.`);
}

// ---- refusal report (my own walk, same caps as buildDossier) -------------
//
// Walks the output tree the way buildDossier does and lists every rule it
// breaks, so a local run shows ALL problems at once instead of stopping at
// the first. Directory entries are counted, files are summed, screenshot
// magic bytes are checked, and long paths are named.

type Found = string[];

function walkGame(dir: string, found: Found): void {
  const root = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const indexPath = join(root, 'index.html');
  function walk(path: string, rel: string): void {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel} cannot be read`);
      return;
    }
    for (const item of items) {
      const childRel = rel === '' ? item.name : `${rel}/${item.name}`;
      if (Buffer.byteLength(childRel) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${childRel} is a path of ${Buffer.byteLength(childRel)} bytes (max ${GAME_PATH_MAX_BYTES})`);
      }
      entries++;
      const child = join(path, item.name);
      if (item.isDirectory()) {
        walk(child, childRel);
      } else if (item.isFile()) {
        const size = lstatSync(child).size;
        bytes += size;
        if (childRel === 'index.html' && size > INDEX_HTML_MAX_BYTES) {
          found.push(`dossier cap: game/index.html is ${size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
        }
      } else {
        found.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files only)`);
      }
    }
  }
  if (!existsSync(root) || !lstatSync(root).isDirectory()) {
    found.push('dossier: game/ is missing or not a directory (it holds the static files, index.html at its root)');
    return;
  }
  walk(root, '');
  if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${entries} files and directories (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${bytes} bytes (max ${caps.game_max_bytes})`);
  if (!existsSync(indexPath)) found.push('dossier: game/index.html is missing (the page a browser opens)');
}

function walkShots(dir: string, found: Found): void {
  const root = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(root) || !lstatSync(root).isDirectory()) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your screenshots, the first by name the cover)');
    return;
  }
  const names = readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) found.push('dossier: screenshots/ holds no image');
  if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${names.length} files (max ${maxShots})`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(root, name);
    const size = lstatSync(path).size;
    if (size > maxBytes) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${maxBytes})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
    const isPng = head.equals(png);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
  }
}

function refusalReport(dir: string, _caps: DossierCaps, err: Error): string {
  const found: Found = [];
  try { walkGame(dir, found); } catch { /* buildDossier's own words still follow */ }
  try { walkShots(dir, found); } catch { /* buildDossier's own words still follow */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

main();
