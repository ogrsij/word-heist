// WORD HEIST — the hand-in program (Node 22, standard library only).
//
// The game itself is the static page under game/: deep-teal vaults, one
// stolen letter a night, and a master key to build from the takings. This
// program copies game/ and screenshots/ into the output directory and
// writes dossier.json there with the vendored make.fun library, exactly
// as the gate will rebuild it. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, mirrored so a local run refuses what the gate
// would refuse: dossier text, screenshot count and size, game tree size.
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
  console.log(`main.ts: handed in game/ and screenshots/; dossier.json is ${dossier.length} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: the dossier house refuses this entry: ${err.message}`);
  console.error('main.ts: fix the file it names and run again — the gate rebuilds the dossier and compares it byte for byte.');
  process.exitCode = 1;
}
