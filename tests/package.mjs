import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'tumble-package-'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function inventory(dir, prefix = '') {
  return readdirSync(dir).sort().flatMap(name => {
    const path = join(dir, name), relative = prefix + name;
    return statSync(path).isDirectory() ? inventory(path, relative + '/') : [[relative, hash(readFileSync(path))]];
  });
}
try {
  assert.equal(hash(readFileSync(join(root, 'vendor/makefun-game.ts'))), 'dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129');
  const manifest = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  assert.equal(manifest.length, 4);
  assert.deepEqual(readdirSync(join(root, 'screenshots')).sort(), manifest.map(shot => shot.name));
  for (const shot of manifest) {
    const bytes = readFileSync(join(root, 'screenshots', shot.name));
    assert(bytes.length <= 262144); assert(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
    assert.equal(bytes.readUInt32BE(16), 1280); assert.equal(bytes.readUInt32BE(20), 900);
  }
  const game = join(root, 'game');
  for (const [name] of inventory(game)) {
    const text = readFileSync(join(game, name), 'utf8');
    assert(!/\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|importScripts)/.test(text), `Network API in ${name}`);
    if (name.endsWith('.html') || name.endsWith('.css')) {
      const refs = [...text.matchAll(/(?:src|href)=["']([^"']+)["']|url\(["']?([^)'"\s]+)/g)].map(match => match[1] || match[2]);
      for (const ref of refs) {
        if (ref.startsWith('data:')) continue;
        const path = resolve(dirname(join(game, name)), ref);
        assert(path.startsWith(game + '/')); assert(statSync(path).isFile(), `Missing ${ref}`);
      }
    }
  }
  function build() {
    const result = spawnSync(process.execPath, [join(root, 'main.ts')], { cwd: temporary,
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: join(temporary, 'product') }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr); return inventory(join(temporary, 'product'));
  }
  const first = build(); assert.deepEqual(build(), first);
  assert.deepEqual(inventory(join(temporary, 'product/game')), inventory(game));
  assert.deepEqual(inventory(join(temporary, 'product/screenshots')), inventory(join(root, 'screenshots')));
  const dossierBytes = readFileSync(join(temporary, 'product/dossier.json'));
  const dossier = JSON.parse(dossierBytes); assert.equal(dossier.schema, 'makefun/dossier/v1');
  assert.equal(dossier.images.length, 4); assert.equal(dossier.cover, 0); assert(dossierBytes.length <= 1572864);
  assert(Buffer.byteLength(dossier.text) <= 163840);
  for (const destination of [root, join(root, 'game'), join(root, 'game/nested'), join(root, 'screenshots')]) {
    const refused = spawnSync(process.execPath, [join(root, 'main.ts')], { env: { ...process.env, MAKEFUN_OUTPUT_DIR: destination }, encoding: 'utf8' });
    assert.notEqual(refused.status, 0); assert(refused.stderr.includes('Choose an output directory'));
  }
  console.log(`PASS vendor identity, local references, image format/dimensions/caps, repeatable builds from another cwd and destination guards (${dossierBytes.length} dossier bytes)`);
  const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', '8081'], { cwd: temporary, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolveReady, reject) => {
      const timer = setTimeout(() => reject(new Error('Preview server startup timeout')), 5000);
      server.once('error', error => { clearTimeout(timer); reject(error); });
      server.once('exit', code => { clearTimeout(timer); reject(new Error(`Preview server exited ${code}`)); });
      server.stdout.once('data', () => { clearTimeout(timer); resolveReady(); });
    });
    for (const [name] of inventory(game)) {
      const response = await fetch('http://127.0.0.1:8081/' + name);
      assert.equal(response.status, 200);
      const mime = name.endsWith('.html') ? 'text/html' : name.endsWith('.css') ? 'text/css' : 'text/javascript';
      assert(response.headers.get('content-type')?.startsWith(mime), `Wrong MIME for ${name}`);
      assert.equal(hash(Buffer.from(await response.arrayBuffer())), hash(readFileSync(join(game, name))));
    }
    const html = await fetch('http://127.0.0.1:8081/'); assert((await html.text()).includes('Tumble Foundry'));
    assert.equal((await fetch('http://127.0.0.1:8081/missing')).status, 404);
    assert.equal((await fetch('http://127.0.0.1:8081/%2e%2e%2fREADME.md')).status, 403);
    console.log('PASS fresh preview server root/assets, MIME delivery, missing files and containment');
  } finally { server.kill(); }
} finally { rmSync(temporary, { recursive: true, force: true }); }
