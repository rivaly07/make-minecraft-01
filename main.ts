// Wick & Stone entry point: copies game/ and screenshots/ to /output and writes dossier.json.
//
//   node main.ts                 build with no baked-in seed
//   node main.ts --seed 7        build with seed 7 as the game's default (a ?seed= URL still wins)
//
// Any failure is reported on stderr and exits 1, so a caller never mistakes a partial /output for
// a finished one.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const USAGE = 'usage: node main.ts [--seed <n>]';

interface BuildOptions {
  seed: number | null;
}

function parseSeed(raw: string): number {
  if (!/^\d+$/.test(raw)) throw new Error(`--seed needs a whole number between 0 and 4294967295, not ${JSON.stringify(raw)}`);
  const seed = Number(raw);
  if (!Number.isSafeInteger(seed) || seed > 0xffffffff) throw new Error(`--seed ${raw} is outside 0..4294967295`);
  return seed;
}

function parseArgs(argv: string[]): BuildOptions {
  let seed: number | null = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === '--seed') {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`--seed needs a value\n${USAGE}`);
      seed = parseSeed(value);
      i += 1;
    } else if (arg.startsWith('--seed=')) {
      seed = parseSeed(arg.slice('--seed='.length));
    } else {
      throw new Error(`unknown argument ${JSON.stringify(arg)}\n${USAGE}`);
    }
  }
  return { seed };
}

// The game reads a `game-seed` meta tag as its default world seed. Injecting it into the copied
// page keeps the repository's own index.html untouched and leaves ?seed= as the override.
function applySeed(outDir: string, seed: number): void {
  const page = join(outDir, 'game', 'index.html');
  const html = readFileSync(page, 'utf8');
  if (html.includes('name="game-seed"')) throw new Error('game/index.html already carries a game-seed tag');
  if (!html.includes('</head>')) throw new Error('game/index.html has no </head> to carry a build seed');
  writeFileSync(page, html.replace('</head>', `<meta name="game-seed" content="${seed}">\n</head>`));
}

function main(): void {
  const { seed } = parseArgs(process.argv.slice(2));

  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  if (seed !== null) applySeed(out, seed);

  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(out, 'game', caps, err));
    process.exitCode = 1;
    return;
  }
  console.log(`main.ts: wrote ${join(out, 'dossier.json')}${seed === null ? '' : ` (default seed ${seed})`}`);
}

function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => { try { return lstatSync(path).isDirectory(); } catch { return false; } };
  const listing = (path: string, shown: string) => { try { return readdirSync(path, { withFileTypes: true }); } catch { found.push(`dossier: ${shown} cannot be read`); return []; } };
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) { directories.push(path); stack.push(path); }
        else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})`);
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)})`);
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory');
  else {
    const shots = listing(shotsDir, 'screenshots/').filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try { found = dossierRefusals(dir, root, caps); } catch {}
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [`main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`, ...found.map((line) => `  ${line}`), `(buildDossier stopped at the first it met: ${err.message})`].join('\n');
}

try {
  main();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}
