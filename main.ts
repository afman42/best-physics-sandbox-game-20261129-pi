// Tumble Foundry hand-in. Run directly with Node.js 22.18 or newer.
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const sourceRoot = fileURLToPath(new URL('.', import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Refuse destinations that could replace the source or recurse into a copied tree.
if ([sourceRoot, join(sourceRoot, 'game'), join(sourceRoot, 'screenshots'), join(sourceRoot, 'vendor')]
  .some(path => destination === resolve(path) || destination.startsWith(resolve(path) + '/') && path !== sourceRoot)) {
  throw new Error('Choose an output directory outside the source game, screenshots and vendor trees.');
}
const names = readdirSync(join(sourceRoot, 'screenshots')).filter(name => !name.startsWith('.')).sort();
if (names.length !== 4) throw new Error('Tumble Foundry requires its four captured screenshots.');
for (const name of names) {
  const image = statSync(join(sourceRoot, 'screenshots', name));
  if (!image.isFile() || image.size > 262144) throw new Error(`Screenshot exceeds the image cap: ${name}`);
}
mkdirSync(destination, { recursive: true });
// Refresh only the three products this entry owns, so repeat builds cannot retain stale assets.
for (const tree of ['game', 'screenshots']) {
  rmSync(join(destination, tree), { recursive: true, force: true });
  cpSync(join(sourceRoot, tree), join(destination, tree), { recursive: true });
}
const dossier = buildDossier(destination, caps);
if (dossier.byteLength > 1572864) throw new Error('Dossier exceeds the competition 1.5 MiB cap.');
writeFileSync(join(destination, 'dossier.json'), dossier);
console.log(`Tumble Foundry: copied the game and ${names.length} screenshots; dossier ${dossier.byteLength} bytes.`);
