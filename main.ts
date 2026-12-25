/**
 * The Farline Signal hand-in: copy the static game and available screenshots,
 * then write a deterministic dossier within the submission caps.
 * Dossier bytes are written as returned so the gate can compare them byte for byte.
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = join(fileURLToPath(new URL('.', import.meta.url)));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(here, 'game'), join(outputDir, 'game'), {
  recursive: true,
  force: true
});

const screenshotsSource = join(here, 'screenshots');
const screenshotsOutput = join(outputDir, 'screenshots');
mkdirSync(screenshotsOutput, { recursive: true });
if (existsSync(screenshotsSource)) {
  cpSync(screenshotsSource, screenshotsOutput, {
    recursive: true,
    force: true
  });
}

writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, caps)
);
