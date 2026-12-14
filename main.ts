// Lanterntide Angler, handed in. The playable game is the static page in
// game/ (open game/index.html and it runs offline — no build, no network).
// This entrypoint is what the grader runs: it stages game/ and
// screenshots/ into the output directory and writes dossier.json through
// the vendored make.fun library, so the dossier a judge reads is exactly
// the one the gate can rebuild.
//
// Locally, point MAKEFUN_OUTPUT_DIR somewhere writable:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To just play: node serve.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's: a 160 KiB dossier text budget, up to four
// screenshots at 256 KiB apiece, and generous room for the game files.
// buildDossier names any cap it refuses on, so a local run surfaces
// problems the grader would otherwise keep to itself.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log('Lanterntide Angler staged: game/, screenshots/ and dossier.json are ready.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
